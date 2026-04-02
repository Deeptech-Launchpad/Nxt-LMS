require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function checkAnswers() {
  const res = await pool.query('SELECT id, question_text, correct_answer, options FROM questions LIMIT 2');
  console.log(JSON.stringify(res.rows, null, 2));
  await pool.end();
}
checkAnswers();
