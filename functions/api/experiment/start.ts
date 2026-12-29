import { books } from '../../../src/server/books';
import { handleStart, type ExperimentEnv } from '../../../src/server/experiment';

/** 평가할 책 6권을 고른다 */
export const onRequestPost = ({ request, env }: { request: Request; env: ExperimentEnv }): Promise<Response> =>
  handleStart(request, env, books);
