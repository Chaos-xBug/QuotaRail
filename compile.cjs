const ts = require(process.argv[2])
const program = ts.createProgram(['src/extension.ts'], {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  strict: true, outDir: 'dist', noEmitOnError: true
})
const result = program.emit()
if (result.emitSkipped) {
  console.error(ts.formatDiagnostics(result.diagnostics, ts.createCompilerHost(program.getCompilerOptions())))
  process.exit(1)
}
