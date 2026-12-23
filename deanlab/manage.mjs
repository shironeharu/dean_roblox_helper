import fs from "node:fs"
import { fileURLToPath } from "node:url"
import path from "node:path"
import { updateRegistry, renderAllowlist } from "../scripts/manage-access.mjs"

// Share validation and KST conversion only. All I/O is relative to this file.
const registryFile = new URL("./registry.json", import.meta.url)
const listFile = new URL("./allowlist.txt", import.meta.url)

export function renderLab(registry) {
    const text = renderAllowlist(registry)
    if (!text.startsWith("DEAN_ACCESS_V1\n")) throw new Error("지원하지 않는 등록 목록 형식입니다.")
    return text.replace(/^DEAN_ACCESS_V1\n/, "DEANLAB_ACCESS_V1\n")
}
export function manage(env) {
    const action = env.ACCESS_ACTION || "list"
    const current = JSON.parse(fs.readFileSync(registryFile, "utf8"))
    const registry = updateRegistry(current, {
        action, id: env.ACCESS_PC_ID, name: env.ACCESS_NAME,
        expires: env.ACCESS_EXPIRES, blocked: env.ACCESS_BLOCKED || "false"
    })
    const list = renderLab(registry)
    if (action !== "list") {
        fs.writeFileSync(registryFile, JSON.stringify(registry, null, 2) + "\n")
        fs.writeFileSync(listFile, list)
    } else if (fs.readFileSync(listFile, "utf8").replace(/\r\n/g, "\n") !== list) {
        throw new Error("DEANLab 등록 목록과 인증 파일이 일치하지 않습니다.")
    }
    if (env.GITHUB_STEP_SUMMARY) {
        const now = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10)
        const safe = s => s.replace(/[&<>"']/g, v => "&#" + v.charCodeAt(0) + ";")
        const rows = registry.devices.map(d => {
            const state = d.blocked ? "차단" : d.expires && d.expires < now ? "만료" : "허용"
            return "<tr><td>" + safe(d.name) + "</td><td><code>" + d.id +
                "</code></td><td>" + state + "</td><td>" + (d.expires || "무기한") + "</td></tr>"
        })
        const table = rows.length ? "<table><tr><th>닉네임</th><th>PC ID</th><th>상태</th><th>만료일 (한국 시간)</th></tr>" +
            rows.join("") + "</table>" : "등록된 PC가 없습니다."
        fs.appendFileSync(env.GITHUB_STEP_SUMMARY, "## DEANLab · PC " + rows.length + "대\n\n" + table + "\n")
    }
    console.log("DEANLab 등록 목록 " + registry.devices.length + "대")
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) manage(process.env)
