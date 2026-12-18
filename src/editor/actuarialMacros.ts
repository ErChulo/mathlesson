// The macros of actuarial-symbols 1.2.0 (its demo/lib/macros.js, MIT), for the editor's macro picker (ADR-0039).
// Every sample is rendered by the library's own parser in actuarial.test.ts, so the list cannot hold a macro that fails.
export type ActuarialMacro = { name: string; syntax: string; sample: string; description: string };
export type ActuarialMacroGroup = { id: string; title: string; rows: ActuarialMacro[] };

export const ACTUARIAL_MACROS: ActuarialMacroGroup[] = [
  {
    "id": "core",
    "title": "Core commands and angles",
    "rows": [
      {
        "name": "\\actsymb",
        "syntax": "\\actsymb[ll][ul][prefix]{sym}{lr}[ur]",
        "sample": "\\actsymb[1][t]{q}{\\firsttop{x}\\secondbottom{y}}",
        "description": "General four-corner actuarial symbol with an optional outer prefix."
      },
      {
        "name": "\\twoletsymb",
        "syntax": "\\twoletsymb[kern]{sym1}{sym2}",
        "sample": "\\twoletsymb{I}{a}",
        "description": "Parenthesised two-letter symbol with tightened kerning between the letters."
      },
      {
        "name": "\\angl",
        "syntax": "\\angl{dur}",
        "sample": "\\angl{n}",
        "description": "Actuarial angle drawn around the duration."
      },
      {
        "name": "\\actuarialangle",
        "syntax": "\\actuarialangle{dur}",
        "sample": "\\actuarialangle{n}",
        "description": "Alias for \\angl."
      },
      {
        "name": "\\angln",
        "syntax": "\\angln",
        "sample": "\\angln",
        "description": "Shorthand for \\angl{n}."
      },
      {
        "name": "\\anglr",
        "syntax": "\\anglr",
        "sample": "\\anglr",
        "description": "Shorthand for \\angl{r}."
      },
      {
        "name": "\\anglk",
        "syntax": "\\anglk",
        "sample": "\\anglk",
        "description": "Shorthand for \\angl{k}."
      }
    ]
  },
  {
    "id": "joint",
    "title": "Joint-life status and precedence",
    "rows": [
      {
        "name": "\\overanglebracket",
        "syntax": "\\overanglebracket{status}",
        "sample": "\\overanglebracket{xy}",
        "description": "Rule with splayed legs over a joint status."
      },
      {
        "name": "\\group",
        "syntax": "\\group{status}",
        "sample": "\\group{xy}",
        "description": "Alias for \\overanglebracket."
      },
      {
        "name": "\\joint",
        "syntax": "\\joint{status}",
        "sample": "\\joint{xy}",
        "description": "Top overline bar over a joint status."
      },
      {
        "name": "\\nthtop",
        "syntax": "\\nthtop[len]{num}{status}",
        "sample": "\\nthtop[0.6em]{2}{y}",
        "description": "Places the precedence number directly above the status."
      },
      {
        "name": "\\nthbottom",
        "syntax": "\\nthbottom[len]{num}{status}",
        "sample": "\\nthbottom{2}{y}",
        "description": "Places the precedence number directly below the status."
      },
      {
        "name": "\\firsttop",
        "syntax": "\\firsttop{status}",
        "sample": "\\firsttop{x}",
        "description": "Places 1 above the status."
      },
      {
        "name": "\\secondtop",
        "syntax": "\\secondtop{status}",
        "sample": "\\secondtop{x}",
        "description": "Places 2 above the status."
      },
      {
        "name": "\\thirdtop",
        "syntax": "\\thirdtop{status}",
        "sample": "\\thirdtop{x}",
        "description": "Places 3 above the status."
      },
      {
        "name": "\\firstbottom",
        "syntax": "\\firstbottom{status}",
        "sample": "\\firstbottom{y}",
        "description": "Places 1 below the status."
      },
      {
        "name": "\\secondbottom",
        "syntax": "\\secondbottom{status}",
        "sample": "\\secondbottom{y}",
        "description": "Places 2 below the status."
      },
      {
        "name": "\\thirdbottom",
        "syntax": "\\thirdbottom{status}",
        "sample": "\\thirdbottom{y}",
        "description": "Places 3 below the status."
      },
      {
        "name": "\\term",
        "syntax": "\\term{x}{n}",
        "sample": "\\term{x}{n}",
        "description": "Term status: 1 over x, a colon, then the actuarial angle of n."
      },
      {
        "name": "\\termxn",
        "syntax": "\\termxn",
        "sample": "\\termxn",
        "description": "Shorthand for \\term{x}{n}."
      },
      {
        "name": "\\pureendow",
        "syntax": "\\pureendow{x}{n}",
        "sample": "\\pureendow{x}{n}",
        "description": "Pure endowment status: x, a colon, then 1 over the angle of n."
      },
      {
        "name": "\\pureendowxn",
        "syntax": "\\pureendowxn",
        "sample": "\\pureendowxn",
        "description": "Shorthand for \\pureendow{x}{n}."
      },
      {
        "name": "\\endow",
        "syntax": "\\endow{x}{n}",
        "sample": "\\endow{x}{n}",
        "description": "Endowment status: x followed by the actuarial angle of n."
      },
      {
        "name": "\\endowxn",
        "syntax": "\\endowxn",
        "sample": "\\endowxn",
        "description": "Shorthand for \\endow{x}{n}."
      }
    ]
  },
  {
    "id": "contingencies",
    "title": "Standard life contingencies",
    "rows": [
      {
        "name": "\\lx",
        "syntax": "\\lx[ll][ul]{lr}[ur]",
        "sample": "\\lx{x}",
        "description": "Life-table survivorship function l."
      },
      {
        "name": "\\Lx",
        "syntax": "\\Lx[ll][ul]{lr}[ur]",
        "sample": "\\Lx{x}",
        "description": "Life-table person-years function L."
      },
      {
        "name": "\\dx",
        "syntax": "\\dx[ll][ul]{lr}[ur]",
        "sample": "\\dx{x}",
        "description": "Life-table decrement d."
      },
      {
        "name": "\\Dx",
        "syntax": "\\Dx[ll][ul]{lr}[ur]",
        "sample": "\\Dx{x}",
        "description": "Commutation function D."
      },
      {
        "name": "\\px",
        "syntax": "\\px[ll][ul]{lr}[ur]",
        "sample": "\\px[t]{x}",
        "description": "Survival probability p."
      },
      {
        "name": "\\qx",
        "syntax": "\\qx[ll][ul]{lr}[ur]",
        "sample": "\\qx{x}",
        "description": "Mortality probability q."
      },
      {
        "name": "\\Ax",
        "syntax": "\\Ax*[ll][ul]{lr}[ur]",
        "sample": "\\Ax{x:\\angln}",
        "description": "Life insurance present value A. \\Ax* adds the continuous bar."
      },
      {
        "name": "\\Ex",
        "syntax": "\\Ex*[ll][ul]{lr}[ur]",
        "sample": "\\Ex{x:\\angln}",
        "description": "Pure endowment factor E. \\Ex* adds the continuous bar."
      },
      {
        "name": "\\ax",
        "syntax": "\\ax**[ll][ul]{lr}[ur]",
        "sample": "\\ax**{x:\\angln}",
        "description": "Life annuity present value a. \\ax* is continuous, \\ax** is due."
      },
      {
        "name": "\\sx",
        "syntax": "\\sx**[ll][ul]{lr}[ur]",
        "sample": "\\sx**{x:\\angln}",
        "description": "Accumulated annuity value s. \\sx* is continuous, \\sx** is due."
      },
      {
        "name": "\\aringx",
        "syntax": "\\aringx[ll][ul]{lr}[ur]",
        "sample": "\\aringx{x}",
        "description": "Complete annuity a with a ring accent."
      },
      {
        "name": "\\eringx",
        "syntax": "\\eringx[ll][ul]{lr}[ur]",
        "sample": "\\eringx{x}",
        "description": "Complete expectation of life e with a ring accent."
      },
      {
        "name": "\\Px",
        "syntax": "\\Px[ll][ul]{lr}[ur]",
        "sample": "\\Px{x}",
        "description": "Direct P grid shortcut."
      },
      {
        "name": "\\Vx",
        "syntax": "\\Vx[ll][ul]{lr}[ur]",
        "sample": "\\Vx{t}",
        "description": "Direct V grid shortcut."
      },
      {
        "name": "\\Wx",
        "syntax": "\\Wx[ll][ul]{lr}[ur]",
        "sample": "\\Wx{x}",
        "description": "Direct W grid shortcut."
      }
    ]
  },
  {
    "id": "twoletter",
    "title": "Increasing and decreasing symbols",
    "rows": [
      {
        "name": "\\IA",
        "syntax": "\\IA*[ll][ul]{lr}[ur]",
        "sample": "\\IA{x:\\angln}",
        "description": "Increasing life insurance (IA). \\IA* adds the continuous bar."
      },
      {
        "name": "\\DA",
        "syntax": "\\DA*[ll][ul]{lr}[ur]",
        "sample": "\\DA*{x:\\angln}",
        "description": "Decreasing life insurance (DA), continuous with the star."
      },
      {
        "name": "\\Ia",
        "syntax": "\\Ia**[ll][ul]{lr}[ur]",
        "sample": "\\Ia**{x:\\angln}",
        "description": "Increasing life annuity (Ia). \\Ia* is continuous, \\Ia** is due."
      },
      {
        "name": "\\Is",
        "syntax": "\\Is**[ll][ul]{lr}[ur]",
        "sample": "\\Is**{x:\\angln}",
        "description": "Increasing accumulated annuity (Is)."
      },
      {
        "name": "\\Da",
        "syntax": "\\Da**[ll][ul]{lr}[ur]",
        "sample": "\\Da{x:\\angln}",
        "description": "Decreasing life annuity (Da)."
      },
      {
        "name": "\\Ds",
        "syntax": "\\Ds**[ll][ul]{lr}[ur]",
        "sample": "\\Ds{x:\\angln}",
        "description": "Decreasing accumulated annuity (Ds)."
      }
    ]
  },
  {
    "id": "premiums",
    "title": "Premiums, reserves and paid-up benefits",
    "rows": [
      {
        "name": "\\premium",
        "syntax": "\\premium*[ll][ul]{benefit}[ur]",
        "sample": "\\premium[t]{\\Ax{\\endowxn}}",
        "description": "Net or gross premium for a benefit. The star adds a continuous bar."
      },
      {
        "name": "\\reserve",
        "syntax": "\\reserve*[ll][ul]{benefit}[ur]",
        "sample": "\\reserve*[t]{\\Ax{x}}",
        "description": "Benefit reserve for a benefit. The star adds a continuous bar."
      },
      {
        "name": "\\paidup",
        "syntax": "\\paidup*[ll][ul]{benefit}[ur]",
        "sample": "\\paidup{\\Ax{\\angln}}",
        "description": "Paid-up insurance benefit for a benefit."
      }
    ]
  }
];
