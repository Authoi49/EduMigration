require('dotenv').config();
const readline = require('node:readline');
const bcrypt = require('bcryptjs');
const { getDb, nowUtcString, queryOne, run } = require('./db');

function readNonTtyLines() {
  return new Promise((resolve) => {
    let buf = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => { buf += chunk; });
    process.stdin.on('end', () => resolve(buf.split(/\r?\n/)));
  });
}

function promptLine(rl, question) {
  return new Promise((resolve) => rl.question(question, (ans) => resolve(ans.trim())));
}

function promptHidden(question) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    stdout.write(question);

    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let password = '';
    function onData(ch) {
      if (ch === '\n' || ch === '\r' || ch === '\u0004') {
        stdin.setRawMode(wasRaw);
        stdin.pause();
        stdin.removeListener('data', onData);
        stdout.write('\n');
        resolve(password);
      } else if (ch === '\u0003') {
        stdin.setRawMode(wasRaw);
        stdout.write('\nCancelled.\n');
        process.exit(1);
      } else if (ch === '\u007f' || ch === '\b') {
        if (password.length > 0) password = password.slice(0, -1);
      } else {
        password += ch;
      }
    }
    stdin.on('data', onData);
  });
}

async function main() {
  try {
    let name = '';
    let email = '';
    let password = '';
    let confirm = '';

    if (process.stdin.isTTY) {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      name = await promptLine(rl, 'Admin Full Name: ');
      email = (await promptLine(rl, 'Admin Email: ')).toLowerCase();
      rl.close();
      password = await promptHidden('Admin Password (hidden, min 8 chars): ');
      confirm = await promptHidden('Confirm Password (hidden): ');
    } else {
      const lines = await readNonTtyLines();
      name = (lines[0] || '').trim();
      email = (lines[1] || '').trim().toLowerCase();
      password = (lines[2] || '').trim();
      confirm = (lines[3] || '').trim();
    }

    if (!name || name.length < 2) {
      console.error('Error: Name must be at least 2 characters.');
      process.exit(1);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      console.error('Error: Valid email address is required.');
      process.exit(1);
    }
    if (password.length < 8) {
      console.error('Error: Password must be at least 8 characters.');
      process.exit(1);
    }
    if (password !== confirm) {
      console.error('Error: Passwords do not match.');
      process.exit(1);
    }

    const db = await getDb();
    const hash = await bcrypt.hash(password, 10);
    const existing = await queryOne(db, 'SELECT id FROM users WHERE email = ?', [email]);

    if (existing) {
      await run(
        db,
        `UPDATE users SET name = ?, password_hash = ?, role = 'owner', is_active = 1, must_change_password = 0, updated_at = ? WHERE id = ?`,
        [name, hash, nowUtcString(), existing.id]
      );
      console.log(`Updated existing account (${email}) to role=owner.`);
    } else {
      await run(
        db,
        `INSERT INTO users (name, email, phone, institution, password_hash, role, is_active, token_version, must_change_password)
         VALUES (?, ?, '', '', ?, 'owner', 1, 1, 0)`,
        [name, email, hash]
      );
      console.log(`Created new owner account (${email}).`);
    }
    process.exit(0);
  } catch (err) {
    console.error('Failed to create admin:', err.message || err);
    process.exit(1);
  }
}

main();
