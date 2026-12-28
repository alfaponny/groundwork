import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { developer } from '@/src/brand/developer';
import { specCoreSchema, type Answers } from '../schemas/spec';

export const generateSpec = async ({
  answers,
  locale,
}: {
  answers: Answers;
  locale: 'sv' | 'en';
}) => {
  const client = new Anthropic();

  const prompt = `You're a product spec writer for ${developer.name},
    ${developer.descriptor}. Given 5 discovery answers, produce a concise product spec.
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
