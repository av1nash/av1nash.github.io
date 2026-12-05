import { defineCollection, z } from 'astro:content';

const blog = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    heroImage: z.string().optional(),
    tags: z.array(z.string()).default([]),
  }),
});

const notes = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    updatedDate: z.coerce.date(),
    topic: z.string(),
    status: z.enum(['seed', 'evergreen']).default('seed'),
  }),
});

export const collections = { blog, notes };
