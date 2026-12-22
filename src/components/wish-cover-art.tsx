import React from "react";

function Keyboard() {
  return (
    <g transform="rotate(-10 80 70)">
      <rect x="13" y="40" width="134" height="69" rx="11" fill="#99b8d9" />
      <rect x="13" y="35" width="134" height="68" rx="11" fill="#d1e5f6" />
      <g strokeWidth="1.5">
        {[0, 1, 2].map((row) =>
          Array.from({ length: 8 }, (_, col) => (
            <rect
              key={row * 8 + col}
              x={21 + col * 15}
              y={43 + row * 13}
              width="12"
              height="10"
              rx="3"
              fill={row === 0 && col === 0 ? "#ff99a8" : col === 7 ? "#adc8e8" : "#fffefd"}
            />
          ))
        )}
        <path d="M22 84h15v10H22zM123 84h15v10h-15z" fill="#adc8e8" />
        <rect x="42" y="84" width="76" height="10" rx="4" fill="#fffefd" />
      </g>
      <path d="M84 29C66 12 81 9 85 16c9-11 18 3-1 13Z" fill="#f38296" stroke="#bc4e6b" />
    </g>
  );
}

function Pajamas() {
  return (
    <g transform="rotate(7 80 66)">
      <path
        d="M64 16q16 6 32 0l25 12q4 2 6 8l18 54-22 8-10-33 2 48q-33 6-70 0l2-48-11 33-21-8 18-54q2-6 6-8Z"
        fill="#ffccd2"
      />
      <path d="m19 79 20 8-3 11-21-8Zm101 8 21-8 4 11-22 8Z" fill="#fff8f7" />
      <path d="M62 21q18 5 36 0L80 55Z" fill="#de8ea0" />
      <path
        d="M64 16 49 34l11 1-4 9 24 12Zm32 0 15 18-11 1 4 9-24 12Z"
        fill="#fff8f7"
      />
      <path d="M80 56v59m-34-10q35 5 68 0" strokeWidth="1.7" />
      <path d="M89 54h18v13q-8 8-18 0Z" fill="#fff8f7" strokeWidth="1.8" />
      <path d="M98 66c-10-7-3-11 0-7 4-4 10 1 0 7Z" fill="#de5975" stroke="none" />
      <path d="M72 64v1m0 16v1m0 16v1" strokeWidth="4" />
    </g>
  );
}

function Jar() {
  return (
    <g transform="rotate(-5 80 66)">
      <path
        d="M48 36v7c0 7-11 6-11 17v42q0 13 13 14 30 3 60 0 13-1 13-14V60c0-11-11-10-11-17v-7Z"
        fill="#faffff"
      />
      <path d="M42 70q18 6 39 0t37 0v30q0 10-9 11-29 3-58 0-9-1-9-11Z" fill="#b2ded4" stroke="none" />
      <path d="M48 32q31-5 64 0v13q-32-3-64 0Z" fill="#c5e4df" />
      <rect x="70" y="13" width="20" height="15" rx="7" fill="#e5b593" />
      <path d="M41 32q0-8 8-8 30-3 62 0 8 0 8 8v5q-39-2-78 0Z" fill="#f4ceae" />
      <path d="M49 62v18m0 7v4" stroke="#fff" strokeWidth="5" />
      <path d="M80 96c-34-24-9-38 0-24 11-14 33 2 0 24Z" fill="#fa93a5" stroke="#bc4e6b" />
    </g>
  );
}

function Gift() {
  return (
    <g transform="rotate(7 80 66)">
      <rect x="33" y="48" width="94" height="66" rx="6" fill="#c6daef" />
      <rect x="26" y="40" width="108" height="22" rx="5" fill="#ecf4fc" />
      <path d="M70 40h20v74H70z" fill="#f49bad" />
      <path d="M80 40C18 47 39-13 80 40c30-56 66-2 0 0Z" fill="#f49bad" />
      <path d="M75 39q-9-9-18-8m28 8q8-9 17-10" />
      <rect x="71" y="30" width="18" height="16" rx="6" fill="#eb768c" />
    </g>
  );
}

function Perfume() {
  return (
    <g transform="rotate(8 80 66)">
      <path d="M66 37 56 19l8-8h32l8 8-10 18Z" fill="#d8c8f4" />
      <path d="M57 19h46m-32 0 5 16m13-16-5 16" strokeWidth="1.6" />
      <rect x="64" y="32" width="32" height="19" rx="5" fill="#f5d4a5" />
      <rect x="36" y="46" width="88" height="69" rx="20" fill="#fffafb" />
      <rect x="42" y="59" width="76" height="50" rx="15" fill="#ffbecf" stroke="none" />
      <circle cx="80" cy="81" r="18" fill="#fffafa" strokeWidth="1.6" />
      <path d="M80 92c-20-15-6-23 0-15 6-8 20 0 0 15Z" fill="#de5975" stroke="none" />
    </g>
  );
}

function Lamp() {
  return (
    <g>
      <path d="M75 57h10v49H75ZM47 116q1-15 33-15t33 15Z" fill="#aac8e2" />
      <path d="M113 63v22" />
      <circle cx="113" cy="87" r="4" fill="#f891aa" />
      <circle cx="80" cy="64" r="16" fill="#ffe4af" />
      <path d="M54 17q26-6 52 0l23 49q-49 6-98 0Z" fill="#fff6e0" />
      <path d="M70 16 59 68h18l2-52Zm22 0 7 52h16l-14-52Z" fill="#ffc7c4" stroke="none" />
    </g>
  );
}

function Coffee() {
  return (
    <g>
      <path d="M61 34c-13-12 9-14-1-25m22 23c-11-8 6-13 1-20" stroke="#b49282" />
      <ellipse cx="76" cy="106" rx="57" ry="11" fill="#bcdcd3" />
      <path d="M111 53c45-13 37 35-8 39l5-11c28-4 32-24 4-18Z" fill="#fff" />
      <path d="M30 51q3 55 44 55t44-55Z" fill="#fffefa" />
      <ellipse cx="74" cy="51" rx="44" ry="11" fill="#c78e6c" />
      <path d="M74 55c-36-9-9-11 0-7 14-5 33 0 0 7Z" fill="#fff6e0" stroke="none" />
      <path d="M74 94c-24-18-6-26 0-17 7-9 24-1 0 17Z" fill="#eb8294" stroke="none" />
    </g>
  );
}

function Book() {
  return (
    <g transform="rotate(-9 80 66)">
      <rect x="39" y="16" width="82" height="99" rx="7" fill="#96b5dd" />
      <rect x="40" y="100" width="79" height="13" rx="6" fill="#fffefa" />
      <path d="M39 106V23q0-9 9-9h72v85H47q-8 0-8 7Z" fill="#bfd9f3" />
      <path d="M53 15v83m16-25h35" />
      <path d="M87 61c-32-20-9-35 0-22 11-13 30 1 0 22Zm9 42v20l7-6 7 6v-20Z" fill="#fa93a5" />
    </g>
  );
}

function Suitcase() {
  return (
    <g transform="rotate(5 80 66)">
      <rect x="64" y="12" width="32" height="36" rx="5" fill="#fff" />
      <path d="M50 104v12m60-12v12" strokeWidth="9" />
      <rect x="28" y="36" width="104" height="73" rx="14" fill="#afdcd3" />
      <path d="M43 37h11v71H43ZM106 37h11v71h-11Z" fill="#fff1db" />
      <rect x="63" y="57" width="34" height="26" rx="4" transform="rotate(-19 80 70)" fill="#fff" />
      <path d="M83 78c-22-8-10-18-5-13 3-10 17-4 5 13Z" fill="#ea718a" stroke="none" />
    </g>
  );
}

function Storefront() {
  return (
    <g transform="rotate(-4 80 66)">
      <rect x="29" y="40" width="102" height="75" rx="6" fill="#fff5df" />
      <rect x="41" y="65" width="36" height="32" rx="4" fill="#c5e4df" />
      <path d="M59 66v30M41 81h36M87 115V69q15-12 30 0v46" fill="#afdcd3" />
      <circle cx="95" cy="91" r="2" fill="#fff" />
      <path d="M20 48 34 24h92l14 24Z" fill="#ffccd2" />
      {Array.from({ length: 6 }, (_, i) => (
        <path key={i} d={"M" + (20 + i * 20) + " 48h20v3a10 10 0 0 1-20 0Z"} fill={i % 2 ? "#fffefa" : "#fa93a5"} />
      ))}
      <path d="M52 24 40 48h20l8-24Zm32 0-4 24h20l-1-24Zm29 0 7 24h20l-14-24Z" fill="#fffefa" />
      <path d="M80 29C58 16 73 4 80 14c7-10 22 2 0 15Z" fill="#eb8294" />
    </g>
  );
}

function Casserole() {
  return (
    <g>
      <path d="M57 33c-12-12 10-14 0-24m23 20c-10-10 10-14 1-23m22 28c-11-9 9-13 0-22" stroke="#b49282" />
      <ellipse cx="80" cy="111" rx="53" ry="9" fill="#bcdcd3" />
      <path d="M29 62C3 47 2 78 33 77m98-15c26-15 27 16-4 15" fill="#f49bad" />
      <path d="M26 56q3 56 54 56t54-56Z" fill="#ffbcc3" />
      <ellipse cx="80" cy="56" rx="54" ry="17" fill="#fffefa" />
      <ellipse cx="80" cy="59" rx="47" ry="12" fill="#f4ceae" strokeWidth="1.5" />
      <path d="M56 61Q31 59 44 42q14 3 12 19 3-23 19-19-1 18-19 19Z" fill="#afdcd3" />
      <ellipse cx="99" cy="52" rx="17" ry="12" fill="#fffefa" />
      <circle cx="99" cy="52" r="6" fill="#ffd492" stroke="none" />
      <path d="M80 102c-27-17-7-27 0-16 7-11 27-1 0 16Z" fill="#fffefa" />
    </g>
  );
}

const covers = new Map([
  ["PLACE", { color: "bg-[#e6f4ef]", Art: Storefront }],
  ["DISH", { color: "bg-[#fbecef]", Art: Casserole }],
  ["数码科技", { color: "bg-[#e9f2fb]", Art: Keyboard }],
  ["服饰鞋包", { color: "bg-[#fbecef]", Art: Pajamas }],
  ["日常小物", { color: "bg-[#e6f4ef]", Art: Jar }],
  ["美妆护肤", { color: "bg-[#fbecef]", Art: Perfume }],
  ["家居生活", { color: "bg-[#e9f2fb]", Art: Lamp }],
  ["美食咖啡", { color: "bg-[#e6f4ef]", Art: Coffee }],
  ["书籍文创", { color: "bg-[#f0eefa]", Art: Book }],
  ["体验旅行", { color: "bg-[#e9f2fb]", Art: Suitcase }],
]);

export function WishCoverArt({ category, kind }: { category: string; kind?: string }) {
  const { color, Art } = covers.get(kind === "PLACE" || kind === "DISH" ? kind : category) ?? { color: "bg-[#f0eefa]", Art: Gift };
  return (
    <div aria-hidden="true" className={`absolute inset-0 flex items-center justify-center ${color} dark:bg-soft`}>
      <svg
        viewBox="0 0 160 132"
        className="h-[54%] w-[49%] translate-y-[6%] dark:brightness-85"
        fill="none"
        stroke="#586982"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <ellipse cx="80" cy="118" rx="54" ry="5" fill="#60779e" opacity=".13" stroke="none" />
        <path d="M14 13q1 9 8 10-7 1-8 10-1-9-8-10 7-1 8-10Z" fill="#fffefa" strokeWidth="2" />
        <path d="M144 7v13m-6-7h12M10 111v10m-5-5h10" stroke="#eb8294" />
        <Art />
      </svg>
    </div>
  );
}
