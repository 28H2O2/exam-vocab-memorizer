#!/usr/bin/env node
/**
 * 功能：从原始 Excel 提取并规范化单词数据，生成前端可直接使用的 words.json。
 * 输入：data/Units_1_2_3_4_9_vocabulary整理.xlsx（来自上级目录复制的原始文件，列：Unit / Text / 类型 / 英文词/短语 / 中文/提示 / 原任务 / 来源文件）
 * 输出：src/data/words.json（数组，每项含 id/unit/word/meaning/type/text/source）
 * 如何运行：npm run extract（需先 npm install -D xlsx）
 * 依赖文件：data/Units_1_2_3_4_9_vocabulary整理.xlsx
 * 项目作用：唯一数据来源，保证与 Excel 一致；后续更新单词只需改 Excel 后重新 extract。
 */
import xlsx from 'xlsx';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import fs from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const xlsxPath = resolve(__dirname, '../data/Units_1_2_3_4_9_vocabulary整理.xlsx');

const wb = xlsx.readFile(xlsxPath);
const ws = wb.Sheets[wb.SheetNames[0]];
const raw = xlsx.utils.sheet_to_json(ws, { defval: '' });

const words = raw
  .map((row, idx) => {
    const unitStr = String(row['Unit'] || '').trim();
    const unit = parseInt(unitStr.replace(/[^\d]/g, ''), 10) || 0;
    const word = String(row['英文词/短语'] || '').trim();
    if (!word) return null;
    return {
      id: `${unit}-${word}-${idx}`,
      unit,
      word,
      meaning: String(row['中文/提示'] || '').trim(),
      type: String(row['类型'] || '').trim(),
      text: String(row['Text'] || '').trim(),
      source: String(row['来源文件'] || '').trim(),
    };
  })
  .filter(Boolean);

const outDir = resolve(__dirname, '../src/data');
fs.mkdirSync(outDir, { recursive: true });
const outPath = resolve(outDir, 'words.json');
fs.writeFileSync(outPath, JSON.stringify(words, null, 2), 'utf8');

console.log(`✅ 成功提取 ${words.length} 个单词，已写入 ${outPath}`);
console.log('Units 分布：', Object.fromEntries(
  Object.entries(
    words.reduce((acc, w) => {
      acc[w.unit] = (acc[w.unit] || 0) + 1;
      return acc;
    }, {})
  ).sort((a, b) => Number(a[0]) - Number(b[0]))
));
