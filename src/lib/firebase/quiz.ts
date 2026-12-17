import { createHash } from "node:crypto";
import type { Quiz, Prompt, DuelResult } from "../game/model";
import { cents } from "../complex";

// Generate code as display text only. No input is ever executed.
type Problem = Prompt & { answer: number; why: string };
export function quizFor(
  room: string,
  pid: string,
  round: number,
  expanded = true,
) {
  const seed = createHash("sha256")
    .update([room, pid, round].join("/"))
    .digest();
  const a = 2 + (seed[0] % 7),
    b = 2 + (seed[1] % 4),
    n = 2 + (seed[2] % 4);
  const questions: Problem[] = [];
  function add(lang: string, source: string, value: number, why: string) {
    const pos = seed[4 + questions.length] % 3;
    // Keep the correct value from always being the middle number.
    const below = Math.min(value, seed[13 + questions.length] % 3);
    const choices = [
      value - below,
      value - below + 1,
      value - below + 2,
    ].filter((candidate) => candidate !== value);
    if (seed[10 + questions.length] % 2) choices.reverse();
    choices.splice(pos, 0, value);
    questions.push({
      lang,
      code: source,
      choices: choices.map(String),
      answer: pos,
      why,
    });
  }
  switch (seed[7] % (expanded ? 16 : 10)) {
    case 0:
      add(
        "JavaScript",
        "console.log(" + a + " + " + b + " * 2)",
        a + b * 2,
        "掛け算を先に計算してから足します。",
      );
      break;
    case 1:
      add(
        "JavaScript",
        "let x = " + a + ";\nx += " + b + ";\nconsole.log(x)",
        a + b,
        "+= は元の値に右の数を足して保存します。",
      );
      break;
    case 2:
      add(
        "Python",
        "print(" + (a + b * 2) + " // " + b + ")",
        Math.floor((a + b * 2) / b),
        "Python の // は小数点以下を切り捨てる整数除算です。",
      );
      break;
    case 3:
      add(
        "Python",
        "print(" + b + " ** 2 + " + a + ")",
        b * b + a,
        "** はべき乗です。2乗してから足します。",
      );
      break;
    case 4:
      add(
        "TypeScript",
        "const x: number | null = null;\nconsole.log(x ?? " + (a + b) + ")",
        a + b,
        "?? は左辺が null または undefined のとき右辺を返します。",
      );
      break;
    case 5:
      add(
        "C",
        "int x = " + (a + b * 2) + ';\nprintf("%d", x / ' + b + ");",
        Math.trunc((a + b * 2) / b),
        "C の int 同士の割り算は小数点以下が切り捨てられます。",
      );
      break;
    case 6:
      add(
        "Java",
        "System.out.println(Math.max(" + a + ", " + (b + 3) + "));",
        Math.max(a, b + 3),
        "Math.max は2つの値のうち大きい方を返します。",
      );
      break;
    case 7:
      add(
        "Go",
        's := "CPay"\nfmt.Println(len(s) + ' + a + ")",
        4 + a,
        'len("CPay") は4文字なので 4 を足します。',
      );
      break;
    case 8:
      add(
        "Rust",
        "let x = " + a + ";\nlet y = { x + " + b + ' };\nprintln!("{}", y);',
        a + b,
        "Rust のブロックは最後の式の値を返します。",
      );
      break;
    case 10:
      add(
        "Kotlin",
        "println(" + a + " % " + b + ")",
        a % b,
        "整数除算の余りです。",
      );
      break;
    case 11:
      add(
        "Swift",
        "print(max(" + a + ", " + b + "))",
        Math.max(a, b),
        "大きい値を返します。",
      );
      break;
    case 12:
      add("PHP", "echo " + a + " ** 2;", a * a, "** は累乗です。");
      break;
    case 13:
      add(
        "C#",
        "Console.WriteLine(" + a + " << 1);",
        a * 2,
        "左に1ビット移動すると2倍です。",
      );
      break;
    case 14:
      add(
        "Lua",
        "print(math.min(" + a + ", " + b + "))",
        Math.min(a, b),
        "小さい値を返します。",
      );
      break;
    case 15:
      add(
        "SQL",
        "SELECT ABS(" + a + " - " + b + ");",
        Math.abs(a - b),
        "差の絶対値です。",
      );
      break;
    default:
      add(
        "Ruby",
        'puts "' + "C".repeat(a) + '".length',
        a,
        "文字列の長さを返します。",
      );
  }
  const values = [a, a + b, a + b + n];
  switch (seed[8] % (expanded ? 16 : 10)) {
    case 0:
      add(
        "JavaScript",
        "const xs = [" + values.join(", ") + "];\nconsole.log(xs[1])",
        a + b,
        "配列の添字は0から。1は2番目の値です。",
      );
      break;
    case 1:
      add(
        "JavaScript",
        "let x = " + a + ";\nconst y = x++;\nconsole.log(y)",
        a,
        "後置の ++ は、増やす前の値を返します。",
      );
      break;
    case 2:
      add(
        "Python",
        "xs = [" + values.join(", ") + "]\nprint(xs[-1])",
        a + b + n,
        "Python の負の添字 -1 は末尾の要素を指します。",
      );
      break;
    case 3:
      add(
        "Python",
        "xs = [" + values.join(", ") + "]\nprint(len(xs[1:]))",
        2,
        "スライス [1:] は先頭を除いた2要素を返します。",
      );
      break;
    case 4:
      add(
        "TypeScript",
        "const pair: [number, number] = [" +
          a +
          ", " +
          (a + b) +
          "];\nconsole.log(pair[0] + pair[1])",
        a + a + b,
        "タプルの0番目と1番目の要素を足しています。",
      );
      break;
    case 5:
      add(
        "C",
        "int a[] = {" +
          values.join(", ") +
          '};\nprintf("%d", a[0] > ' +
          b +
          " ? a[2] : a[1]);",
        a > b ? a + b + n : a + b,
        "三項演算子は条件が真なら : の左、偽なら右を選びます。",
      );
      break;
    case 6:
      add(
        "Java",
        'String s = "' +
          "A".repeat(a) +
          '";\nSystem.out.println(s.length() + 1);',
        a + 1,
        "String.length() は文字数を返します。",
      );
      break;
    case 7:
      add(
        "Go",
        "x, y := " + a + ", " + (a + b) + "\nx, y = y, x\nfmt.Println(x)",
        a + b,
        "Go の多重代入で x と y の値が入れ替わります。",
      );
      break;
    case 8:
      add(
        "Rust",
        "let v = vec![" +
          values.join(", ") +
          '];\nprintln!("{}", v.len() + v[0]);',
        3 + a,
        "v.len() は要素数3、v[0] は先頭の値です。",
      );
      break;
    case 10:
      add(
        "Ruby",
        "puts [" + a + ", " + b + ", 0].first",
        a,
        "先頭の要素です。",
      );
      break;
    case 11:
      add(
        "Python",
        "print([" + a + ", " + b + ", 1][-2])",
        b,
        "末尾から2番目です。",
      );
      break;
    case 12:
      add(
        "Swift",
        "print(Array(0..<" + n + ").count)",
        n,
        "上端を含まない範囲です。",
      );
      break;
    case 13:
      add(
        "Kotlin",
        "println(listOf(" + a + ", " + b + ").sum())",
        a + b,
        "リストを合計します。",
      );
      break;
    case 14:
      add(
        "Lua",
        "print(({" + a + ", " + b + "})[1])",
        a,
        "添字は1から始まります。",
      );
      break;
    case 15:
      add(
        "JavaScript",
        "console.log(new Set([" + a + ", " + a + ", 0]).size)",
        2,
        "重複は1個と数えます。",
      );
      break;
    default:
      add(
        "Ruby",
        "xs = [" + values.join(", ") + "]\nputs xs.size * " + b,
        3 * b,
        "配列の要素数3に掛け算します。",
      );
  }
  switch (seed[9] % (expanded ? 16 : 10)) {
    case 0:
      add(
        "JavaScript",
        "let s = 0;\nfor (let i=0; i<" +
          n +
          "; i++) {\n  s += i;\n}\nconsole.log(s)",
        (n * (n - 1)) / 2,
        "0から" + (n - 1) + "までを合計します。",
      );
      break;
    case 1:
      add(
        "JavaScript",
        "const xs = [" +
          values.join(", ") +
          "];\nconst ys = xs.filter(\n  x => x > " +
          (a + b) +
          "\n);\nconsole.log(ys.length)",
        1,
        "filter は条件に合う要素だけを残します。真ん中の値は含みません。",
      );
      break;
    case 2:
      add(
        "Python",
        "print(sum(range(" + (n + 1) + ")))",
        ((n + 1) * n) / 2,
        "range(" + (n + 1) + ") は 0 から " + n + " までの合計になります。",
      );
      break;
    case 3:
      add(
        "Python",
        "xs = [x * 2 for x in [" + a + ", " + b + "]]\nprint(xs[1])",
        b * 2,
        "リスト内包表記で各要素を2倍にした1番目を取り出します。",
      );
      break;
    case 4:
      add(
        "TypeScript",
        "const f = (x: number): number => x + " +
          b +
          ";\nconsole.log(f(f(" +
          a +
          ")))",
        a + 2 * b,
        "内側から順に関数を2回呼びます。",
      );
      break;
    case 5:
      add(
        "C",
        "int s = 1;\nfor (int i = 1; i <= " +
          n +
          '; i++) s += i;\nprintf("%d", s);',
        1 + (n * (n + 1)) / 2,
        "初期値 1 に 1 から " + n + " までを足します。",
      );
      break;
    case 6:
      add(
        "Java",
        "int s = 0;\nfor (int x : new int[]{" +
          a +
          ", " +
          b +
          "}) s += x;\nSystem.out.println(s);",
        a + b,
        "拡張 for 文で配列の全要素を合計します。",
      );
      break;
    case 7:
      add(
        "Go",
        "s := 0\nfor i := 0; i < " + n + "; i++ {\n  s += 2\n}\nfmt.Println(s)",
        2 * n,
        "ループは " + n + " 回実行され、毎回 2 を足します。",
      );
      break;
    case 8:
      add(
        "Rust",
        "let s: i32 = (1..=" + n + ').sum();\nprintln!("{}", s);',
        (n * (n + 1)) / 2,
        "1..=" +
          n +
          " は両端を含む範囲なので 1 から " +
          n +
          " までの和になります。",
      );
      break;
    case 10:
      add(
        "Python",
        "print(sum(range(" + n + ")))",
        (n * (n - 1)) / 2,
        "0から上限の手前まで足します。",
      );
      break;
    case 11:
      add(
        "PHP",
        'echo strlen(str_repeat("ab", ' + n + "));",
        2 * n,
        "2文字ずつ繰り返します。",
      );
      break;
    case 12:
      add(
        "C++",
        "int x = " + a + ";\nstd::cout << ++x;",
        a + 1,
        "前置なので先に1増やします。",
      );
      break;
    case 13:
      add(
        "C#",
        "Console.WriteLine(" + a + " > " + b + " ? 1 : 0);",
        Number(a > b),
        "条件が真なら1です。",
      );
      break;
    case 14:
      add(
        "Go",
        "fmt.Println(" + a + " ^ " + b + ")",
        a ^ b,
        "各ビットの排他的論理和です。",
      );
      break;
    case 15:
      add(
        "Rust",
        'println!("{}", ' + a + " & 1);",
        a & 1,
        "最下位ビットだけを残します。",
      );
      break;
    default:
      add(
        "Ruby",
        "s = " + a + "\n" + n + ".times { s += 1 }\nputs s",
        a + n,
        n + " 回ブロックが実行されて 1 ずつ増えます。",
      );
  }
  return { id: seed.toString("hex").slice(32), questions };
}
export function publicQuiz(q: ReturnType<typeof quizFor>): Quiz {
  return {
    id: q.id,
    questions: q.questions.map(({ lang, code, choices }) => ({
      lang,
      code,
      choices,
    })),
  };
}
export function grade(
  q: ReturnType<typeof quizFor>,
  answers: number[] | undefined,
  partial = false,
) {
  if (
    !Array.isArray(answers) ||
    answers.length !== q.questions.length ||
    !q.questions.every(
      (_, i) =>
        Number.isInteger(answers[i]) &&
        answers[i] >= (partial ? -1 : 0) &&
        answers[i] < 3,
    )
  )
    throw Error("全問に回答してください");
  const review = q.questions.map((p, i) => ({
    lang: p.lang,
    code: p.code,
    answer: p.choices[p.answer],
    selected: p.choices[answers[i]] ?? "未回答",
    why: p.why,
  }));
  return {
    review,
    score: review.filter((x) => x.selected === x.answer).length,
  };
}
export function resolveBattle(
  id: string,
  own: ReturnType<typeof grade>,
  opponent: number,
  name: string,
  axis: "re" | "im",
  stake: number,
  gain = 1,
): DuelResult {
  const change =
    (own.score > opponent ? gain : Math.sign(own.score - opponent)) * stake;
  return {
    ...own,
    id,
    name,
    opponent,
    delta: axis === "re" ? cents(change) : cents(0, change),
  };
}
