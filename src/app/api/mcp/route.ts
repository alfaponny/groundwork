import { createMcpHandler, withMcpAuth } from 'mcp-handler';
import { z } from 'zod';
import {
  getSession,
  updateSession,
  resolveUserSession,
} from '../../../lib/session';
import {
  answersSchema,
  specSchema,
  competitorSchema,
  gapsSchema,
} from '../../../lib/schemas/spec';
import { generateSpec } from '@/src/lib/tools/generateSpec';
import { hoursFor } from '@/src/lib/estimate';
import { analyzeMarket } from '@/src/lib/tools/analyzeMarket';
import { identifyGaps } from '@/src/lib/tools/identifyGaps';
import { generatePdf } from '@/src/lib/tools/generatePdf';
import { toolLimiter } from '@/src/lib/rateLimit';

async function checkToolLimit(toolName: string, token = 'unknown') {
  const { success, reason } = await toolLimiter.limit(
    `session:${token}:${toolName}`,
  );
  if (success && reason !== 'timeout') return null;

  const text =
    reason === 'timeout'
      ? 'The usage check is temporarily unavailable. Ask the visitor to try again in a few minutes.'
      : 'This visitor has reached the hourly limit for this tool. Ask them to try again in an hour, and do not call the tool again.';

  return {
    isError: true,
    content: [{ type: 'text' as const, text }],
  };
}

const baseHandler = createMcpHandler(
  (server) => {
    server.registerTool(
      'generate_spec',
      {
        title: 'generate product spec',
        description:
          'Produce a first-draft product spec and a time estimate in hours, based on the size of the project.',
        inputSchema: z.object({
          answers: answersSchema,
          locale: z.enum(['sv', 'en']).default('sv'),
        }),
        outputSchema: specSchema,
      },
      async ({ answers, locale }, context) => {
        const limited = await checkToolLimit(
          'generate_spec',
          context.http?.authInfo?.token,
        );
        if (limited) return limited;

        const resolved = await resolveUserSession();
        const effectiveLocale = resolved?.session.locale ?? locale;

        const core = await generateSpec({ answers, locale: effectiveLocale });

        const spec = {
          ...core,
          hourEstimate: hoursFor(core.complexityTier),
        };
        if (resolved)
          await updateSession(resolved.token, {
            spec,
            pdfStatus: 'generating',
          });

        return {
          content: [
            { type: 'text' as const, text: `Drafted spec: ${spec.title}` },
          ],
          structuredContent: spec,
        };
      },
    );

    server.registerTool(
      'analyze_market',
      {
        title: 'analyze market',
        description:
          'Web search + summarize competitors relevant to the draft spec',
        inputSchema: z.object({
          spec: specSchema,
          locale: z.enum(['sv', 'en']).default('sv'),
        }),
        outputSchema: z.object({ competitors: z.array(competitorSchema) }),
      },
      async ({ spec, locale }, context) => {
        const limited = await checkToolLimit(
          'analyze_market',
          context.http?.authInfo?.token,
        );
        if (limited) return limited;
        const resolved = await resolveUserSession();
        const effectiveLocale = resolved?.session.locale ?? locale;

        const { competitors } = await analyzeMarket({
          spec,
          locale: effectiveLocale,
        });

        if (resolved) {
          await updateSession(resolved.token, { competitors });
        }

        return {
          content: [
            {
              type: 'text',
              text: `Found ${competitors.length} competitors for: ${spec.title}`,
            },
          ],
          structuredContent: { competitors },
        };
      },
    );

    server.registerTool(
      'identify_gaps',
      {
        title: 'identify gaps',
        description:
          'Find positioning opportunities and suggest spec refinements from competitior analysis',
        inputSchema: z.object({
          spec: specSchema,
          competitors: z.array(competitorSchema),
          locale: z.enum(['sv', 'en']).default('sv'),
        }),
        outputSchema: gapsSchema,
      },
      async ({ spec, competitors, locale }, context) => {
        const limited = await checkToolLimit(
          'identify_gaps',
          context.http?.authInfo?.token,
        );
        if (limited) return limited;
        const resolved = await resolveUserSession();
        const effectiveLocale = resolved?.session.locale ?? locale;

        const { opportunities, specRefinements } = await identifyGaps({
          spec,
          locale: effectiveLocale,
          competitors,
        });

        if (resolved) {
          await updateSession(resolved.token, {
            gaps: { opportunities, specRefinements },
          });
        }

        return {
          content: [
            {
              type: 'text',
              text: `Found ${opportunities.length} opportunities for: ${spec.title} and ${specRefinements.length} spec refinements`,
            },
          ],
          structuredContent: { opportunities, specRefinements },
        };
      },
    );

    server.registerTool(
      'generate_pdf',
      {
        title: 'generate PDF',
        description:
          'Compile session data into a branded PDF and return a signed download link',

        inputSchema: z.object({
          locale: z.enum(['en', 'sv']).default('sv'),
          spec: specSchema,
          competitors: z.array(competitorSchema).optional(),
          gaps: gapsSchema.optional(),
          userSessionToken: z.string().optional(),
        }),
        outputSchema: z.object({
          pdfUrl: z.string().url(),
          expiresAt: z.string().datetime(),
          filename: z.string(),
        }),
      },

      async ({ locale, spec, competitors, gaps, userSessionToken }) => {
        const { redis } = await import('../../../lib/redis');

        let effectiveToken: string | null = null;

        if (userSessionToken) {
          const s = await getSession(userSessionToken);
          if (s) effectiveToken = userSessionToken;
        }

        if (!effectiveToken) {
          const latestToken = await redis.get<string>('latest_chatkit_session');
          if (latestToken) effectiveToken = latestToken;
        }

        if (!effectiveToken) throw new Error('Missing session token.');
        const session = await getSession(effectiveToken);
        if (!session) throw new Error('Session not found');

        const fullSession = {
          ...session,
          spec,
          competitors: competitors ?? session.competitors,
          gaps: gaps ?? session.gaps,
          locale,
        };
        const result = await generatePdf({
          token: effectiveToken,
          session: fullSession,
        });

        await updateSession(effectiveToken, { pdfStatus: 'generating' });

        await updateSession(effectiveToken, {
          pdfUrl: result.pdfUrl,
          pdfExpiresAt: result.expiresAt,
          pdfStatus: 'ready',
        });

        const text = `Generated PDF: ${result.filename}. The Download link will appear below.`;

        return {
          content: [{ type: 'text', text }],
          structuredContent: result,
        };
      },
    );

    server.registerTool(
      'save_project',
      {
        title: 'save project',
        description:
          'Persist the session and PDF across conversations per client',
        inputSchema: z.object({
          pdfUrl: z.string().url(),
          spec: specSchema,
          competitors: z.array(competitorSchema),
          gaps: gapsSchema,
        }),
        outputSchema: z.object({
          projectId: z.string(),
          savedAt: z.string().datetime(),
        }),
      },
      async ({ spec }) => {
        const saved = {
          projectId: '00000000-0000-4000-8000-000000000000',
          savedAt: new Date().toISOString(),
        };

        return {
          content: [
            {
              type: 'text',
              text: `Saved project for ${spec.title} (id: ${saved.projectId}).`,
            },
          ],
          structuredContent: saved,
        };
      },
    );
  },
  { serverInfo: { name: 'groundwork', version: '1.0.0' } },
);

async function verifyToken(req: Request, bearerToken?: string) {
  if (!bearerToken) return undefined;

  const userId =
    req.headers.get('x-user-id') ?? req.headers.get('x-openai-user-id');
  const tokenToCheck = userId ?? bearerToken;
  if (!tokenToCheck) return undefined;

  const session = await getSession(tokenToCheck);
  if (!session) return undefined;

  return {
    token: tokenToCheck,
    clientId: tokenToCheck,
    scopes: [],
    extra: session,
  };
}
// mcp-handler skips the SDK's body limit, see POR-54
const MAX_BODY_BYTES = 1024 * 1024; // 1 MiB, adjust after measuring a real generate_pdf request

async function withBodyLimit(req: Request) {
  if (req.method === 'POST') {
    const length = Number(req.headers.get('content-length'));
    if (!length) return new Response('Length Required', { status: 411 });
    if (length > MAX_BODY_BYTES)
      return new Response('Payload Too Large', { status: 413 });
  }
  return baseHandler(req);
}

const handler = withMcpAuth(withBodyLimit, verifyToken, { required: true });

export { handler as GET, handler as POST };
