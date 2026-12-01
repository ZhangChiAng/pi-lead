// 发现上游 subagent 示例的变化：对比上游在“基准版本”和“本机 pi 版本”之间的差异。
// 只负责发现，不合并，也不修改基准版本号。
//
// 用法：npm run upstream:check
// 基准版本记录在 package.json 的 upstream.pi 字段。

import { execFileSync, spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const PACKAGE = "@earendil-works/pi-coding-agent";
const EXAMPLE_DIR = "examples/extensions/subagent";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const base = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).upstream?.pi;
if (!base) fail("package.json 中没有 upstream.pi 字段");

// 本机全局安装的 pi
const localPi = path.join(execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim(), PACKAGE);
if (!fs.existsSync(localPi)) fail(`找不到全局安装的 pi：${localPi}`);
const local = JSON.parse(fs.readFileSync(path.join(localPi, "package.json"), "utf8")).version;

console.log(`基准版本 ${base}，本机 pi ${local}`);
const order = compareVersions(local, base);
if (order === 0) {
	console.log("版本一致，无需检查。");
	process.exit(0);
}
if (order < 0) {
	console.log("本机 pi 比基准版本旧：应升级本机 pi，而不是同步上游。");
	process.exit(0);
}

// 本机较新：从 npm 取基准版本，对比整个上游示例目录
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pi-lead-upstream-"));
try {
	console.log(`正在从 npm 获取 ${PACKAGE}@${base} ...`);
	const tarball = execFileSync("npm", ["pack", `${PACKAGE}@${base}`, "--pack-destination", tmp, "--silent"], {
		encoding: "utf8",
	})
		.trim()
		.split("\n")
		.pop();
	execFileSync("tar", ["-xzf", path.join(tmp, tarball), "-C", tmp, `package/${EXAMPLE_DIR}`]);

	const baseDir = path.join(tmp, "package", EXAMPLE_DIR);
	const localDir = path.join(localPi, EXAMPLE_DIR);
	const baseFiles = listFiles(baseDir);
	const localFiles = listFiles(localDir);
	const all = [...new Set([...baseFiles, ...localFiles])].sort();

	const changes = [];
	for (const file of all) {
		const inBase = baseFiles.includes(file);
		const inLocal = localFiles.includes(file);
		if (inBase && inLocal) {
			if (!fs.readFileSync(path.join(baseDir, file)).equals(fs.readFileSync(path.join(localDir, file)))) {
				changes.push({ file, kind: "修改" });
			}
		} else {
			changes.push({ file, kind: inLocal ? "新增" : "删除" });
		}
	}

	if (changes.length === 0) {
		console.log(`上游示例目录在 ${base} 和 ${local} 之间没有变化，只需把 package.json 的 upstream.pi 更新为 ${local}。`);
		process.exit(0);
	}

	console.log(`\n上游示例目录（${EXAMPLE_DIR}）有 ${changes.length} 处变化：`);
	for (const { file, kind } of changes) console.log(`  ${kind}  ${file}`);
	console.log();
	for (const { file, kind } of changes) {
		const a = kind === "新增" ? "/dev/null" : path.join(baseDir, file);
		const b = kind === "删除" ? "/dev/null" : path.join(localDir, file);
		const { stdout } = spawnSync("diff", ["-u", "--label", `${base}/${file}`, "--label", `${local}/${file}`, a, b], {
			encoding: "utf8",
		});
		process.stdout.write(stdout);
	}
	console.log(`\n手动合并后，把 package.json 的 upstream.pi 更新为 ${local}，和合并的改动放在同一个提交里。`);
} finally {
	fs.rmSync(tmp, { recursive: true, force: true });
}

function listFiles(dir, prefix = "") {
	const files = [];
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const rel = path.join(prefix, entry.name);
		if (entry.isDirectory()) files.push(...listFiles(path.join(dir, entry.name), rel));
		else files.push(rel);
	}
	return files;
}

// 只比较 x.y.z 数字部分，足够判断升降
function compareVersions(a, b) {
	const pa = a.split(/[.-]/).map(Number);
	const pb = b.split(/[.-]/).map(Number);
	for (let i = 0; i < 3; i++) {
		if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
	}
	return 0;
}

function fail(message) {
	console.error(message);
	process.exit(1);
}
