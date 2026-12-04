export default {
  serverExternalPackages: ['kuromoji','onnxruntime-node'],
  outputFileTracingIncludes: {
    '/api/pronunciation': ['./node_modules/kuromoji/dict/*'],
    '/api/speech': ['./voice-assets/*.mjs','./voice-assets/*.wasm','./voice-assets/*.onnx','./voice-assets/*.json','./voice-assets/*.md',
      './node_modules/onnxruntime-node/bin/napi-v6/linux/' + process.arch + '/*']
  },
  outputFileTracingExcludes: {
    '/api/speech': ['./voice-assets/*.tgz','./node_modules/onnxruntime-node/bin/napi-v6/darwin/**','./node_modules/onnxruntime-node/bin/napi-v6/win32/**',
      './node_modules/onnxruntime-node/bin/napi-v6/linux/' + (process.arch==='arm64'?'x64':'arm64') + '/**']
  }
};
