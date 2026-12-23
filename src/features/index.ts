import type { Feature } from '../core/feature';
import { gitignore } from './gitignore';
import { testes } from './testes';

/** Ponto único de registro: todo módulo novo entra nesta lista. */
export const features: readonly Feature[] = [testes, gitignore];
