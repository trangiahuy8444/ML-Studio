import { spawnSync } from 'node:child_process';
import { GRAD_MODULES } from '../src/curriculum/index.ts';

const GRAD_MARKER = '__GRAD__';

function parseModuleArg(argv) {
  const idx = argv.indexOf('--module');
  if (idx === -1) return null;
  const val = Number(argv[idx + 1]);
  if (!Number.isInteger(val) || val <= 0) {
    console.error(`Giá trị --module không hợp lệ: ${argv[idx + 1] ?? '(thiếu)'}`);
    process.exit(2);
  }
  return val;
}

function runPythonExercise(code) {
  const res = spawnSync('python3', ['-'], {
    input: code,
    encoding: 'utf-8',
    maxBuffer: 10 * 1024 * 1024,
  });
  const stdout = res.stdout ?? '';
  const stderr = res.stderr ?? '';
  const gradLine = stdout
    .split(/\r?\n/)
    .find((line) => line.startsWith(GRAD_MARKER));
  let report = null;
  if (gradLine) {
    try {
      report = JSON.parse(gradLine.slice(GRAD_MARKER.length));
    } catch {
      report = null;
    }
  }
  return { status: res.status ?? 1, stdout, stderr, report };
}

function main() {
  const targetModId = parseModuleArg(process.argv.slice(2));
  const modules = targetModId
    ? GRAD_MODULES.filter((m) => m.id === targetModId)
    : GRAD_MODULES;

  if (targetModId && modules.length === 0) {
    console.error(`Không tìm thấy Học phần ${targetModId}`);
    process.exit(2);
  }

  const rows = [];
  let hasFailure = false;

  for (const mod of modules) {
    for (const unit of mod.units) {
      for (const ex of unit.exercises) {
        const solRun = runPythonExercise(`${ex.setup}\n${ex.solution}\n${ex.test}\n`);
        const stRun = runPythonExercise(`${ex.setup}\n${ex.starter}\n${ex.test}\n`);

        const solChecks = solRun.report?.id === ex.id && Array.isArray(solRun.report.checks)
          ? solRun.report.checks
          : [];
        const stChecks = stRun.report?.id === ex.id && Array.isArray(stRun.report.checks)
          ? stRun.report.checks
          : [];

        const solPassCount = solChecks.filter((c) => c.ok === true).length;
        const solOk =
          solRun.status === 0 &&
          solChecks.length > 0 &&
          solPassCount === solChecks.length;

        const stFailCount = stChecks.filter((c) => c.ok === false).length;
        const stOk = stRun.status === 0 && stChecks.length > 0 && stFailCount > 0;

        const passed = solOk && stOk;
        if (!passed) hasFailure = true;

        const noteParts = [];
        if (!solOk) {
          noteParts.push(
            solRun.status !== 0
              ? `solution exit ${solRun.status}: ${solRun.stderr.trim().split('\n').pop() ?? ''}`
              : `solution ${solPassCount}/${solChecks.length}`,
          );
        }
        if (!stOk) {
          noteParts.push(`starter passed unexpectedly (${stChecks.length} checks)`);
        }

        rows.push({
          module: `M${mod.id}`,
          unit: unit.id,
          id: ex.id,
          solution: `${solPassCount}/${solChecks.length}`,
          starterFail: `${stFailCount}/${stChecks.length}`,
          status: passed ? 'PASS' : 'FAIL',
          note: noteParts.join('; '),
        });
      }
    }
  }

  console.log('\nKết quả kiểm chứng bài tập Pyodide:');
  console.table(rows);
  const passTotal = rows.filter((r) => r.status === 'PASS').length;
  console.log(`Tổng kết: ${passTotal}/${rows.length} bài tập đạt chuẩn.`);

  if (hasFailure || rows.length === 0) {
    process.exit(1);
  }
}

main();
