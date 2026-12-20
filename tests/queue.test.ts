import { describe, expect, it, vi } from "vitest"
import { classifyUntilSettled, COULDNT_CLASSIFY, enqueue } from "@/lib/queue"
import { quickLabel } from "@/lib/quick-label"
import type { ClassifyResponse } from "@/lib/types"

const URL_ = "https://s.example/reviews/a"
const label = { ...quickLabel(URL_), label_type: "full" as const }
const quick = quickLabel(URL_)

function client(responses: ClassifyResponse[]) {
  return vi.fn(async () => responses.shift()!)
}
const noSleep = vi.fn(async () => {})

describe("classifyUntilSettled", () => {
  it("sleeps for retryAfterMs on wait, then sends again", async () => {
    const send = client([{ status: "wait", retryAfterMs: 4200 }, { status: "ok", label, cached: false }])
    const onWaiting = vi.fn()
    const res = await classifyUntilSettled(URL_, "s.example", "precrawl", { classify: send, sleep: noSleep, onWaiting })
    expect(res).toEqual({ kind: "full", label })
    expect(noSleep).toHaveBeenCalledWith(4200)
    expect(onWaiting).toHaveBeenCalledOnce()
    expect(send).toHaveBeenCalledTimes(2)
  })

  it("retries once on retry, then gives up", async () => {
    const send = client([{ status: "retry" }, { status: "retry" }])
    expect(await classifyUntilSettled(URL_, "s.example", "precrawl", { classify: send, sleep: noSleep })).toEqual({
      kind: "failed",
      message: COULDNT_CLASSIFY,
    })
    expect(send).toHaveBeenCalledTimes(2)
  })

  it("maps unreadable and budget to quick labels", async () => {
    expect(
      await classifyUntilSettled(URL_, "s", "precrawl", { classify: client([{ status: "unreadable", label: quick, reason: "Blocked" }]) })
    ).toEqual({ kind: "quick", label: quick, why: "unreadable", reason: "Blocked" })
    expect(await classifyUntilSettled(URL_, "s", "precrawl", { classify: client([{ status: "budget", label: quick }]) })).toEqual({
      kind: "quick",
      label: quick,
      why: "budget",
    })
  })

  it("stops when cancelled", async () => {
    const send = client([{ status: "wait", retryAfterMs: 10 }])
    let stop = false
    const res = await classifyUntilSettled(URL_, "s", "precrawl", {
      classify: send,
      sleep: async () => {
        stop = true
      },
      cancelled: () => stop,
    })
    expect(res).toEqual({ kind: "cancelled" })
  })
})

describe("enqueue", () => {
  it("runs one task at a time, in order, even when one fails", async () => {
    const log: string[] = []
    const task = (name: string, fail = false) => async () => {
      log.push(`start ${name}`)
      await new Promise((r) => setTimeout(r, 5))
      log.push(`end ${name}`)
      if (fail) throw new Error(name)
    }
    await Promise.allSettled([enqueue(task("a")), enqueue(task("b", true)), enqueue(task("c"))])
    expect(log).toEqual(["start a", "end a", "start b", "end b", "start c", "end c"])
  })
})
