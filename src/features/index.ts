import type { Feature } from '../core/feature';
import { esconder } from './esconder';
import { tema } from './tema';
import { testes } from './testes';

/** Ponto único de registro: todo módulo novo entra nesta lista. */
export const features: readonly Feature[] = [testes, esconder, tema];
