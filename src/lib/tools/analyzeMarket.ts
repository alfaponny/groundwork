import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { competitorSchema, type Spec } from '../schemas/spec';
import { z } from 'zod';

const marketSchema = z.object({
  competitors: z.array(competitorSchema).min(1).max(5),
});

export const analyzeMarket = async ({
  spec,
  locale,
}: {
  spec: Spec;
  locale: 'sv' | 'en';
}) => {
  const client = new Anthropic();

  const prompt = `Use web_search to find 3–5 real competitors. 
  For each: name, URL, one-liner, 2–3 strengths, 2–3 weaknesses. Prefer current sources. 
  IMPORTANT: Every string field in your JSON output MUST be written in ${locale === 'sv' ? 'Swedish' : 'English'}. This is a hard requirement — do not copy English text from search results. Translate or rewrite everything in ${locale === 'sv' ? 'Swedish' : 'English'} before including it in your response.`;

  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: JSON.stringify(spec) },
  ];
  let containerId: string | undefined;

  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await client.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      system: prompt,
      messages,
      tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 5 }],
      output_config: {
        format: zodOutputFormat(marketSchema),
        effort: 'medium',
      },
      container: containerId,
    });
    containerId = response.container?.id ?? containerId;

    if (response.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: response.content });
      continue;
    }

    if (!response.parsed_output) {
      throw new Error(
        `analyzeMarket failed: stop_reason=${response.stop_reason}`,
      );
    }
    return response.parsed_output;
  }

  throw new Error('analyzeMarket: still paused after 5 attempts');
};
