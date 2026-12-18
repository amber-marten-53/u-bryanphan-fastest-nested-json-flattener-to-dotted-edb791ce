# Fastest Nested JSON Flattener to Dotted CSV

[![make.fun competition](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/amber-marten-53/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/rank.svg)](https://make.fun)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/amber-marten-53/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/reward.svg)](https://make.fun)

A pure Node.js 22 (standard library only) flattener for JSON arrays of objects.
It expands nested objects into dotted column names, keeps arrays as compact
JSON strings, sorts all unique column names with JavaScript's default UTF-16
string order, and writes an RFC 4180-style CSV table with LF line endings.

## Run

```sh
MAKEFUN_INPUT_DIR=/path/to/input MAKEFUN_OUTPUT_DIR=/path/to/output node main.ts
```

The input directory holds one `<id>.in` JSON file; the program writes
`<id>.out` in the output directory. Under the grader the directories default to
`/input` and `/output`.

## Output rules

- Every object row is flattened in input order; nested plain objects join keys
  with `.` while arrays are kept as `JSON.stringify(array)` text.
- Columns are all unique flattened names sorted with `Array#sort()` (UTF-16
  code units), including keys that contain dots, quotes, commas or spaces.
- Null and missing fields are empty cells; an empty object contributes no
  columns. A field is quoted only when it holds a comma, double quote, LF or CR.
- Every line, including the header and the last row, ends with a single LF.
