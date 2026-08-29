/**
 * Work.
 *
 * A short ladder rather than a long one: enough rungs that smarts and schooling
 * visibly matter, few enough that the list is readable on a phone. Salaries are
 * in the game's single abstract currency and are gross annual figures.
 *
 * The requirements are the whole progression system. A teenager can only reach
 * the part-time rows; finishing school opens the middle; a degree opens the top.
 */

import type { JobDefinition } from '../engine/types';

export const JOBS: readonly JobDefinition[] = [
  // Teenage work. Small money, and mostly there so the first pay packet lands
  // before adulthood does.
  {
    id: 'paper-round',
    title: 'Paper round',
    salary: 2400,
    minAge: 14,
    maxAge: 18,
    partTime: true,
  },
  {
    id: 'supermarket-shifts',
    title: 'Supermarket shifts',
    salary: 6200,
    minAge: 16,
    maxAge: 21,
    partTime: true,
  },
  {
    id: 'cafe-weekends',
    title: 'Weekends in a cafe',
    salary: 5400,
    minAge: 16,
    maxAge: 24,
    partTime: true,
  },

  // Entry-level work, open to anybody who has finished school.
  {
    id: 'warehouse-operative',
    title: 'Warehouse operative',
    salary: 24000,
    minAge: 18,
  },
  {
    id: 'care-assistant',
    title: 'Care assistant',
    salary: 25500,
    minAge: 18,
  },
  {
    id: 'admin-assistant',
    title: 'Administrative assistant',
    salary: 27000,
    minAge: 18,
    minEducation: 'highSchool',
  },
  {
    id: 'delivery-driver',
    title: 'Delivery driver',
    salary: 28500,
    minAge: 21,
  },

  // Skilled work: a trade, or a good head, or both.
  {
    id: 'electrician',
    title: 'Electrician',
    salary: 42000,
    minAge: 21,
    minEducation: 'highSchool',
    minSmarts: 45,
  },
  {
    id: 'bookkeeper',
    title: 'Bookkeeper',
    salary: 39000,
    minAge: 21,
    minEducation: 'highSchool',
    minSmarts: 55,
  },
  {
    id: 'paramedic',
    title: 'Paramedic',
    salary: 46000,
    minAge: 22,
    minEducation: 'highSchool',
    minSmarts: 60,
  },

  // Graduate work.
  {
    id: 'primary-teacher',
    title: 'Primary school teacher',
    salary: 48000,
    minAge: 22,
    minEducation: 'graduated',
    minSmarts: 55,
  },
  {
    id: 'civil-engineer',
    title: 'Civil engineer',
    salary: 62000,
    minAge: 23,
    minEducation: 'graduated',
    minSmarts: 70,
  },
  {
    id: 'software-developer',
    title: 'Software developer',
    salary: 71000,
    minAge: 22,
    minEducation: 'graduated',
    minSmarts: 72,
  },
  {
    id: 'solicitor',
    title: 'Solicitor',
    salary: 84000,
    minAge: 25,
    minEducation: 'graduated',
    minSmarts: 80,
  },
  {
    id: 'consultant-physician',
    title: 'Consultant physician',
    salary: 118000,
    minAge: 32,
    minEducation: 'graduated',
    minSmarts: 88,
  },
];
