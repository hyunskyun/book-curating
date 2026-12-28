import { handleQuestion, handleStatus, type Env } from '../../src/server/question';

interface Context { request: Request; env: Env }

/** AI를 켰는지 알려 준다 */
export const onRequestGet = ({ env }: Context): Response => handleStatus(env);
/** 맞춤 질문 하나를 만든다 */
export const onRequestPost = ({ request, env }: Context): Promise<Response> => handleQuestion(request, env);
