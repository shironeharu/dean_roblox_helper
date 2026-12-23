import { test } from "node:test"
import assert from "node:assert/strict"
import { updateRegistry } from "../scripts/manage-access.mjs"
import { renderLab } from "./manage.mjs"

const initial = {schema: 1, devices: []}
const id = "DEAN-" + Array(4).fill("0123ABCD").join("-")
const opts = {action:"upsert", id, name:"딘", expires:"2028-02-29", blocked:"false"}
test("DEANLab 전용 형식, 한국 시간, 이름, 수정, 차단, 해제", () => {
    assert.equal(renderLab(initial), "DEANLAB_ACCESS_V1\n")
    const reg = updateRegistry(initial, opts)
    const line = id+"|0|20280229145959|"+Buffer.from(opts.name).toString("base64")+"\n"
    assert.equal(renderLab(reg), "DEANLAB_ACCESS_V1\n"+line)
    const blocked = updateRegistry(reg, {action:"block",id})
    assert.equal(renderLab(blocked),renderLab(reg).replace("|0|","|1|"))
    assert.deepEqual(updateRegistry(blocked, {action:"unblock",id}), reg)
    const renamed = updateRegistry(reg, {...opts,name:"다른 이름",expires:""})
    assert.equal(renamed.devices.length,1)
    assert.match(renderLab(renamed), /\|0\|-\|/)
    assert.deepEqual(updateRegistry(renamed,{action:"list"}),renamed)
    assert.equal(initial.devices.length,0)
})
test("입력 오류와 중복 ID 거부", () => {
    for(const change of [{id:"?"}, {name:"<foo>"}, {expires:"2029-02-29"}, {name:"x\ny"}, {action:"other"}])
        assert.throws(()=>updateRegistry(initial,{...opts,...change}))
    const reg = updateRegistry(initial,opts)
    assert.throws(()=>renderLab({...reg,devices:reg.devices.concat(reg.devices)}))
})
