const { spawn } = require('child_process');

process.env.NEXT_DISABLE_OUTPUT_TRACE = '1';

const child = spawn('next', ['build'], { stdio: 'inherit', shell: true });

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
