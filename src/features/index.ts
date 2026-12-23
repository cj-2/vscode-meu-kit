import type { Feature } from '../core/feature';
import { esconder } from './esconder';
import { testes } from './testes';

/** Ponto único de registro: todo módulo novo entra nesta lista. */
export const features: readonly Feature[] = [testes, esconder];
