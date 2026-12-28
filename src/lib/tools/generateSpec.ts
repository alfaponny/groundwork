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
