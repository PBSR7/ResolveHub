import { z } from 'zod';
import { CATEGORIES, PRIORITIES, STATUSES } from './constants.js';
const email = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((s) => s.toLowerCase());
const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72)
  .refine((s) => Buffer.byteLength(s, 'utf8') <= 72, 'Password must not exceed 72 UTF-8 bytes.');
export const registration = z
  .object({ name: z.string().trim().min(2).max(80), email, password })
  .strict();
export const login = z
  .object({
    email,
    password: z
      .string()
      .min(1)
      .max(72)
      .refine((s) => Buffer.byteLength(s, 'utf8') <= 72),
  })
  .strict();
const ticketFields = {
  title: z.string().trim().min(5).max(120),
  description: z.string().trim().min(10).max(2000),
  category: z.enum(CATEGORIES),
  priority: z.enum(PRIORITIES),
};
export const createTicket = z.object(ticketFields).strict();
const objectIdString = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid ID.')
  .transform((s) => s.toLowerCase());
export const updateTicket = z
  .object({ ...ticketFields, status: z.enum(STATUSES), assignedTo: objectIdString.nullable() })
  .partial()
  .strict()
  .refine((o) => Object.keys(o).length > 0, 'Provide at least one field to update.');
export const listQuery = z
  .object({
    q: z.string().trim().max(100).default(''),
    status: z.enum(STATUSES).optional(),
    priority: z.enum(PRIORITIES).optional(),
    category: z.enum(CATEGORIES).optional(),
    assignee: z.union([z.enum(['me', 'unassigned']), objectIdString]).optional(),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();
export const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid ticket ID.');
export const commentId = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid comment ID.');
export const newComment = z
  .object({
    body: z
      .string()
      .trim()
      .min(1, 'Write a comment before sending.')
      .max(2000, 'Comments are limited to 2,000 characters.'),
  })
  .strict();
