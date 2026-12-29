import { books } from '../../src/server/books';
import { handleData, type DataEnv } from '../../src/server/data';

/** 비밀번호가 맞으면 실험 응답을 준다 */
export const onRequestPost = ({ request, env }: { request: Request; env: DataEnv }): Promise<Response> =>
  handleData(request, env, books);
