import assert from "node:assert/strict";
import test from "node:test";
import { Aggregator } from "../src/aggregate.js";
import { ConfigError, validateConfig } from "../src/config.js";
import { loadStaticSource } from "../src/sources/static.js";
import type { StaticSourceConfig } from "../src/types.js";

test("loads date-only events as all-day events with exclusive ends", () => {
  const source: StaticSourceConfig = {
    id: "japantown",
    label: "Japantown",
    type: "static",
    defaultLocation: "San Francisco, CA",
    events: [
      { uid: "one-day", title: "One day", date: "2027-04-10" },
      {
        uid: "two-days",
        title: "Two days",
        date: "2027-08-07",
        endDate: "2027-08-08",
        status: "TENTATIVE",
      },
    ],
  };

  const [oneDay, twoDays] = loadStaticSource(source);
  assert.equal(oneDay?.allDay, true);
  assert.equal(oneDay?.start.toISOString(), "2027-04-10T00:00:00.000Z");
  assert.equal(oneDay?.end.toISOString(), "2027-04-11T00:00:00.000Z");
  assert.equal(oneDay?.location, "San Francisco, CA");
  assert.equal(twoDays?.end.toISOString(), "2027-08-09T00:00:00.000Z");
  assert.equal(twoDays?.status, "TENTATIVE");
});

test("timed static recurrences keep their local hours and remain visible while in progress", async () => {
  const config = validateConfig({
    timezone: "America/Los_Angeles",
    window: { daysBack: 0 },
    sources: [
      {
        id: "gym",
        label: "Gym",
        type: "static",
        events: [
          {
            uid: "open-gym",
            title: "Open Gym",
            date: "2026-10-31",
            startTime: "09:00",
            endTime: "17:00",
            rrule: "FREQ=WEEKLY;COUNT=2",
          },
        ],
      },
    ],
  });
  const aggregator = new Aggregator(config, { now: () => new Date("2026-10-31T19:00:00Z") });
  const { events } = await aggregator.getSnapshot();

  assert.deepEqual(
    events.map(({ start, end, allDay }) => ({
      start: start.toISOString(),
      end: end.toISOString(),
      allDay,
    })),
    [
      { start: "2026-10-31T16:00:00.000Z", end: "2026-11-01T00:00:00.000Z", allDay: false },
      { start: "2026-11-07T17:00:00.000Z", end: "2026-11-08T01:00:00.000Z", allDay: false },
    ],
  );
});

test("rejects incomplete, malformed, or reversed static event times", () => {
  for (const times of [
    { startTime: "09:00" },
    { startTime: "09:00", endTime: "24:00" },
    { startTime: "09:00", endTime: "08:00" },
  ]) {
    assert.throws(
      () => validateConfig({
        sources: [{
          id: "gym",
          label: "Gym",
          type: "static",
          events: [{ uid: "open-gym", title: "Open Gym", date: "2026-10-31", ...times }],
        }],
      }),
      /endTime/,
    );
  }
});

test("validates static source events", () => {
  assert.throws(
    () =>
      validateConfig({
        sources: [{ id: "x", label: "X", type: "static", events: [] }],
      }),
    ConfigError,
  );

  assert.throws(
    () =>
      validateConfig({
        sources: [
          {
            id: "x",
            label: "X",
            type: "static",
            events: [{ uid: "a", title: "A", date: "2027-02-30" }],
          },
        ],
      }),
    /real date/,
  );

  assert.throws(
    () =>
      validateConfig({
        sources: [
          {
            id: "x",
            label: "X",
            type: "static",
            events: [
              { uid: "a", title: "A", date: "2027-04-10" },
              { uid: "a", title: "B", date: "2027-04-11" },
            ],
          },
        ],
      }),
    /duplicate static event uid/,
  );
});
