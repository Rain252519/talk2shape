// 生成结果的统一边界。所有本地或外部引擎都必须经过这里，才能进入课堂编辑器。
import { validateSpec } from '../web/src/core/validator.js';

export function finalizeGenerationResult({ provider, spec, warnings = [], elapsedMs = 0, ...meta }) {
  const checked = validateSpec(spec);
  const mergedWarnings = [...new Set([...(warnings || []), ...(checked.warnings || [])])];
  if (!checked.ok) {
    const error = new Error(`生成结果未通过模型校验：${checked.errors.join('；')}`);
    error.code = 'INVALID_GENERATION_RESULT';
    error.validation = checked;
    throw error;
  }
  return {
    ok: true,
    provider: provider || 'local',
    spec,
    warnings: mergedWarnings,
    elapsedMs: Math.max(0, Number(elapsedMs) || 0),
    ...meta,
  };
}

export function generationFailure(error, { provider = 'unknown', elapsedMs = 0, warnings = [] } = {}) {
  return {
    ok: false,
    provider,
    spec: null,
    warnings: [...warnings, error?.message || '生成失败'],
    elapsedMs: Math.max(0, Number(elapsedMs) || 0),
    error: error?.message || '生成失败',
  };
}

