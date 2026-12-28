import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { developer } from '@/src/brand/developer';
import { specCoreSchema, type Answers } from '../schemas/spec';
import { HOUR_ESTIMATE } from '@/src/lib/estimate';

export const generateSpec = async ({
  answers,
  locale,
}: {
  answers: Answers;
  locale: 'sv' | 'en';
}) => {
  const client = new Anthropic();

  const tiers = Object.entries(HOUR_ESTIMATE)
    .map(([tier, { min, max }]) => `- ${tier}: ${min}–${max} hours`)
    .join('\n');

  const prompt = `You're a product spec writer for ${developer.name},
    ${developer.descriptor}. Given a visitor's answer to the discovery questions, produce a concise product spec. 
    
    Judge the size as the hours ${developer.name}, working alone, would need to build it, and choose the tier whose range fits:
    ${tiers}

    Use Karina's own projects as reference points:
    - large, top of the range: Groundwork. An AI chat that interviews a visitor about their project, does web research, and produces a branded PDF with an estimate, using an MCP server for its tools, session storage and email.
    - large, low of the range: Kleer–Aboard payroll integration. A weekly sync that keeps employee data in the payroll system Kleer up to date with the HR system Aboard, and flags people who only exist in one of them.

    Smaller jobs, for comparison:
    - small: fixing a broken contact form, or a few changes to an existing site.
    - medium: a website of a few pages for a small business, with a simple booking or contact flow. 

    If the project builds on existing code written by someone else, which Karina hasn't seen (not a standard platform like Shopify or WordPress), choose the higher tier when you're unsure between two.
    
    Respond in ${locale === 'sv' ? 'Swedish' : 'English'}.`;

  const response = await client.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    system: prompt,
    messages: [{ role: 'user', content: JSON.stringify(answers) }],
    output_config: {
      format: zodOutputFormat(specCoreSchema),
      effort: 'medium',
    },
  });

  if (!response.parsed_output) {
    throw new Error(`generateSpec failed: stop_reason=${response.stop_reason}`);
  }

  return response.parsed_output;
};
