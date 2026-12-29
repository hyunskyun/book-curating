import { handleExperimentStatus, type ExperimentEnv } from '../../../src/server/experiment';

/** 실험을 열었는지 알려 준다 */
export const onRequestGet = ({ env }: { env: ExperimentEnv }): Response => handleExperimentStatus(env);
