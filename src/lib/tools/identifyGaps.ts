import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { gapsSchema, type Spec, type Competitor } from '../schemas/spec';

export const identifyGaps = async ({
  locale,
  spec,
  competitors,
}: {
  spec: Spec;
  competitors: Competitor[];
  locale: 'sv' | 'en';
}) => {
  const client = new Anthropic();

  const prompt = `Find positioning opportunities 
  and suggest spec refinements from competitor analysis.
       Respond in ${locale === 'sv' ? 'Swedish' : 'English'}.`;

  const response = await client.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    system: prompt,
    messages: [
      { role: 'user', content: JSON.stringify({ spec, competitors }) },
    ],
    output_config: {
      format: zodOutputFormat(gapsSchema),
      effort: 'medium',
    },
  });

  if (!response.parsed_output) {
    throw new Error(`identifyGaps failed: stop_reason=${response.stop_reason}`);
  }

  return response.parsed_output;
};
