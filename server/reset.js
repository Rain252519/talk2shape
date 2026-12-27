// 清空演示数据：请先停止正在运行的服务，再执行 npm run reset；下次 npm start 会自动重新生成示范班级与课堂
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, 'data');
if (!fs.existsSync(dataDir)) {
  console.log('没有发现 data/ 目录，无需重置。');
} else {
  try {
    fs.rmSync(dataDir, { recursive: true, force: true });
    console.log('演示数据已清空。重新运行 npm start 会自动生成新的示范班级、课堂与展厅。');
  } catch (e) {
    console.error('清空失败：请先停止正在运行的服务（关闭 npm start 的终端）后再执行 npm run reset。');
    console.error(String(e.message || e));
    process.exit(1);
  }
}
