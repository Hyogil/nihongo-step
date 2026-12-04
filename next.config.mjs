export default {
  serverExternalPackages: ['kuromoji','@echogarden/espeak-ng-emscripten'],
  outputFileTracingIncludes: {
    '/api/pronunciation': ['./node_modules/kuromoji/dict/*'],
    '/api/speech': ['./node_modules/kuromoji/dict/*','./node_modules/@echogarden/espeak-ng-emscripten/espeak-ng.data']
  }
};
