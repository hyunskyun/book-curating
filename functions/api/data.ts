import { books } from '../../src/server/books';
import { handleData } from '../../src/server/data';
import type { ExperimentEnv } from '../../src/server/experiment';

/** 실험 응답을 누구에게나 준다 */
export const onRequestGet = ({ env }: { env: ExperimentEnv }): Promise<Response> => handleData(env, books);
