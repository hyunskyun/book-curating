import { handleSubmit, type ExperimentEnv } from '../../../src/server/experiment';

/** 평가를 저장하고 정답을 준다 */
export const onRequestPost = ({ request, env }: { request: Request; env: ExperimentEnv }): Promise<Response> =>
  handleSubmit(request, env);
