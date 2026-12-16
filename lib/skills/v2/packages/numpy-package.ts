/**
 * lib/skills/v2/packages/numpy-package.ts
 *
 * Production Batch 2 Curriculum Package: NumPy Numerical Computing
 * Grounded in NumPy Developers official broadcasting & ndarray docs.
 * Coding labs execute pure Python stdlib vectorization & matrix math in python3 -I.
 */

import { FullSkillPackage } from "../types";
import { getSkillBySlug } from "../catalog";
import { getVerifiedSourcesForSkill } from "../source-registry";

const numpySkill = getSkillBySlug("numpy")!;
const numpySources = getVerifiedSourcesForSkill("numpy");

export const NUMPY_SKILL_PACKAGE: FullSkillPackage = {
  skill: numpySkill,
  sources: numpySources,
  lessons: [
    {
      id: "np-v2-lesson-1",
      skillSlug: "numpy",
      moduleId: "np-mod-1",
      moduleTitle: "Contiguous Memory, Strides & Broadcasting Mechanics",
      slug: "ndarray-strides-and-broadcasting",
      title: "Why NumPy Beats Python Loops: Contiguous Memory, Views & Broadcasting",
      order: 1,
      practiceMode: "code_runner",
      prerequisites: ["python"],
      estimatedMinutes: 25,
      sourceIds: ["src-numpy-ndarray", "src-numpy-broadcasting"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "NumPy's `ndarray` stores homogeneous numeric values in one contiguous C-order (or Fortran-order) typed byte buffer described by `shape` and `strides`, enabling SIMD C loops without Python per-element boxing overhead.",
        whyItMatters:
          "Misunderstanding broadcasting shapes (`(N,) + (N, 1)` producing an accidental `(N, N)` outer matrix!) causes catastrophic O(N²) out-of-memory crashes during ML preprocessing.",
        whereUsed:
          "Feature standardization, cosine similarity matrices, image batch tensors, and neural layer linear projections.",
        howItWorksInternally:
          "A standard Python `list[float]` holds pointers scattered across heap `PyObject` structs, forcing type checks and pointer chasing inside every iteration. An `ndarray` stores raw `float64` bytes contiguously; slicing `arr[:, ::2]` merely adjusts byte `strides` without copying memory (returning a view). During binary operations (`A + B`), NumPy aligns shapes from the trailing (rightmost) axis leftward: dimensions match if they are equal OR one of them equals `1`.",
        detailedExplanation:
          "Before performing row-wise vs column-wise normalization in ML pipelines, always verify array rank explicitly: subtracting a 1D column mean `(D,)` from a feature matrix `(N, D)` broadcasts across `N` samples cleanly (`(N, D) - (D,)`), whereas subtracting row means `(N,)` without `keepdims=True` fails with `ValueError: operands could not be broadcast together` (or worse, silently broadcasts wrongly if `N == D`!). Use `arr.mean(axis=1, keepdims=True)` -> shape `(N, 1)` every time.",
        syntaxAndTerminology: [
          "Broadcasting rule: compare shapes right-to-left; dimensions compatible iff `d1 == d2` or `d1 == 1` or `d2 == 1`.",
          "`keepdims=True`: preserves rank `(N, 1)` instead of collapsing to `(N,)`.",
          "View vs Copy: basic slices share memory buffer; fancy indexing (`arr[[0, 2]]`) allocates a copy.",
        ],
        stepByStepExamples: [
          {
            title: "Safe Feature Z-Score Normalization Mechanics (Zero Std Guard)",
            code: `# Equivalent NumPy expression: (X - X.mean(axis=0, keepdims=True)) / np.where(std == 0, 1.0, std)\ndef zscore_normalize_matrix(matrix):\n    if not matrix or not matrix[0]:\n        return []\n    n_rows, n_cols = len(matrix), len(matrix[0])\n    means = [sum(row[c] for row in matrix) / n_rows for c in range(n_cols)]\n    out = []\n    stds = []\n    for c in range(n_cols):\n        var = sum((row[c] - means[c]) ** 2 for row in matrix) / n_rows\n        s = var ** 0.5\n        stds.append(s if s > 0 else 1.0)\n    return [[round((row[c] - means[c]) / stds[c], 4) for c in range(n_cols)] for row in matrix]`,
            walkthrough: "Guards constant columns where `std == 0` so division by zero never injects `NaN`s into ML models.",
            expectedOutput: "Zero-mean unit-variance standardized feature matrix",
          },
        ],
        visualDiagramAscii: `Shape A: (3, 4)     Align from right:\nShape B: (   4) --> (1, 4) broadcasts safely across axis 0 -> Output (3, 4)\nTrap:    (3,) + (3, 1) ---> broadcasts to (3, 3) outer matrix!`,
        commonMistakes: [
          {
            mistake: "Subtracting `row_means = X.mean(axis=1)` from a square `(N, N)` matrix without `keepdims=True`.",
            fix: "Pass `keepdims=True` so shape `(N, 1)` subtracts per row rather than per column!",
          },
        ],
        industryApplications: ["Feature scaling, Euclidean distance batching, and embedding dot products."],
        interviewRelevance: ["Broadcast compatibility puzzles (`(3, 1) + (4,)`) and square-matrix `keepdims` silent bug."],
        connectionToPrevious: "Extends Python memory references to contiguous typed numeric buffers.",
      },
      hinglish: {
        whatIsIt:
          "NumPy ka `ndarray` ek hi data type ke numbers ko ek continuous C memory buffer mein store karta hai (`shape` aur `strides` metadata ke saath), jisse loops bina Python object overhead ke C-speed par chalte hain.",
        whyItMatters:
          "Agar aap `(N,) + (N, 1)` broadcasting shapes samjhe bina vector add karte hain, toh result silently ek `(N, N)` matrix ban sakta hai aur training pipeline memory se crash ho sakti hai.",
        whereUsed:
          "ML feature scaling, embedding cosine similarity matrices, aur batch image preprocessing mein.",
        howItWorksInternally:
          "Python `list` mein har element ke liye alag Heap pointer follow karna padta hai, jabki `ndarray` mein raw `float64` bytes lagatar rakhi hoti hain. Binary operation ke waqt NumPy shapes ko RIGHT side se match karta hai: har axis ya toh barabar ho, ya kisi ek ka size `1` ho.",
        detailedExplanation:
          "Matrix rows ko normalize karte waqt hamesha `keepdims=True` lagayein (`X.mean(axis=1, keepdims=True)`), warna square matrix `(N, N)` mein `(N,)` silently column-wise subtract ho jayega bina koi error diye! Aur constant column par `std == 0` guard zaroor rakhein taaki `NaN` na bane.",
        syntaxAndTerminology: [
          "Broadcasting rule: right-to-left axes compare hote hain (`equal` ya `1`).",
          "`keepdims=True`: shape `(N, 1)` preserve rakhta hai.",
        ],
        stepByStepExamples: [
          {
            title: "Safe Column Z-Score Normalization",
            code: `# Guard constant feature columns (std == 0 -> 1.0) so division produces 0.0 instead of NaN`,
            walkthrough: "Har feature column ka mean aur population std nikal kar `NaN`-free scale karta hai.",
            expectedOutput: "Standardized matrix with zero NaNs.",
          },
        ],
        commonMistakes: [
          {
            mistake: "Slice view mutate karne par original array change ho jana expect na karna.",
            fix: "Independent array chahiye toh `.copy()` call karein.",
          },
        ],
        industryApplications: ["Embedding similarity aur vectorized feature engineering."],
        interviewRelevance: ["Broadcasting shape rules aur view vs copy traps."],
        connectionToPrevious: "Python lists ke object aliasing se contiguous C buffer optimization tak progress.",
      },
      exercises: [
        {
          id: "np-v2-ex-broadcast",
          kind: "guided_coding",
          difficulty: "guided",
          promptEn:
            "Implement `broadcast_add_row_bias(matrix: list[list[float]], bias: list[float]) -> list[list[float]]` simulating NumPy `(N, D) + (D,)` broadcasting. Raise `ValueError` if `bias` length differs from column count `D`.",
          promptHinglish:
            "`broadcast_add_row_bias(matrix, bias)` likho jo NumPy `(N, D) + (D,)` broadcasting ki tarah har row mein `bias` add kare aur column mismatch par `ValueError` raise kare.",
          starterCode: `def broadcast_add_row_bias(matrix: list, bias: list) -> list:\n    # Validate shape match (len(row) == len(bias)) and return new matrix\n    pass\n`,
          entryFunction: "broadcast_add_row_bias",
          language: "python",
          testCases: [
            {
              id: "npt1",
              input: "[[1, 2], [3, 4]], bias=[10, -1]",
              args: [[[1, 2], [3, 4]], [10, -1]],
              expected: [[11, 1], [13, 3]],
              isHidden: false,
            },
            {
              id: "npt2",
              input: "empty matrix",
              args: [[], [1, 2]],
              expected: [],
              isHidden: true,
            },
          ],
          explanationEn: "Check empty matrix cleanly; verify every row matches `len(bias)`, otherwise raise `ValueError`; build shifted rows.",
          explanationHinglish: "Empty matrix par `[]` return karein aur har row ka length `len(bias)` se validate karke biased rows banayein.",
        },
        {
          id: "np-v2-ex-mcq-1",
          kind: "assessment_mcq",
          difficulty: "beginner",
          promptEn: "According to NumPy's broadcasting rules, what output shape results from adding arrays with shapes `(5, 1)` and `(1, 4)`?",
          promptHinglish: "NumPy broadcasting rules ke according `(5, 1)` aur `(1, 4)` shape ke arrays ko add karne par output shape kya banega?",
          options: [
            "`ValueError`: shapes cannot broadcast",
            "`(5, 4)`",
            "`(5, 1)`",
            "`(6, 5)`",
          ],
          correctIndex: 1,
          explanationEn: "Comparing trailing dimensions right-to-left: `(1 vs 4)` broadcasts to `4`, `(5 vs 1)` broadcasts to `5`, yielding `(5, 4)`.",
          explanationHinglish: "Right side se compare karne par `(1, 4) -> 4` aur `(5, 1) -> 5` expand hokar `(5, 4)` shape banta hai.",
        },
      ],
    },
    {
      id: "np-v2-lesson-2",
      skillSlug: "numpy",
      moduleId: "np-mod-2",
      moduleTitle: "Dot Products, Cosine Similarity & Numerical Stability",
      slug: "dot-products-and-stability",
      title: "Matrix Multiplication (`@`), Vector Norms & Avoiding Softmax Overflow",
      order: 2,
      practiceMode: "code_runner",
      prerequisites: ["ndarray-strides-and-broadcasting"],
      estimatedMinutes: 25,
      sourceIds: ["src-numpy-ndarray", "src-numpy-broadcasting"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "Matrix multiplication (`A @ B`), L2 normalization, and numerically stable reductions (`max`-shifted softmax) turn brittle linear algebra formulas into overflow-free AI primitives.",
        whyItMatters:
          "Naive `math.exp(x)` on logits around `800` overflows IEEE-754 float64 into `inf` (`NaN` loss during training), and forgetting zero-norm guards divides by zero on blank embeddings.",
        whereUsed:
          "RAG semantic cosine retrieval, Transformer attention logits, and batch linear classification.",
        howItWorksInternally:
          "Subtracting `max(logits)` before computing `exp(x - m)` cancels out cleanly in the numerator and denominator (`e^(x-m) / sum(e^(x_i-m)) == e^x / sum(e^x_i)`) while ensuring every exponent satisfies `x - m <= 0`, guaranteeing `exp(x - m) in (0, 1]` with zero overflow!",
        detailedExplanation:
          "For RAG vector similarity (`cosine(a, b) = (a · b) / (||a|| * ||b||)`), pre-normalizing stored embeddings to unit length reduces online query scoring to a single BLAS dot product (`Q @ docs.T`). Always guard `norm == 0` before dividing.",
        syntaxAndTerminology: [
          "`@` operator computes matrix multiplication (replaces elementwise `*`).",
          "Shift-invariant Softmax: subtract `max(logits)` first so `exp` never exceeds `1.0`.",
        ],
        stepByStepExamples: [
          {
            title: "Overflow-Safe Softmax in Pure Python / NumPy Logic",
            code: `import math\ndef stable_softmax(logits):\n    if not logits:\n        return []\n    m = max(logits)\n    exps = [math.exp(x - m) for x in logits]\n    s = sum(exps)\n    return [round(v / s, 6) for v in exps]`,
            walkthrough: "Even for `logits = [1000.0, 1001.0]`, subtracting `1001.0` keeps exponents `[-1.0, 0.0]`—zero overflow!",
            expectedOutput: "[0.268941, 0.731059]",
          },
        ],
        commonMistakes: [
          {
            mistake: "Using `*` instead of `@` for 2D matrix multiplication in NumPy.",
            fix: "Always use `@` (`np.matmul`) for matrix products and `*` strictly for elementwise scaling.",
          },
        ],
        industryApplications: ["LLM temperature sampling and RAG cosine vector retrieval."],
        interviewRelevance: ["Frequently asked in ML Engineering interviews: derive stable log-sum-exp / softmax shift."],
        connectionToPrevious: "Applies broadcasting/reduction invariance from Lesson 1 to real AI kernels.",
      },
      hinglish: {
        whatIsIt:
          "Matrix multiplication (`@`), L2 unit norms aur numerically stable reductions (`max`-shifted softmax) bina IEEE-754 overflow ya NaN crashes ke ML computations chalate hain.",
        whyItMatters:
          "Bina `max` shift ke `exp(800)` chalane par float64 `inf / inf = NaN` de deta hai aur neural training crash ho jati hai.",
        whereUsed:
          "RAG cosine search, Transformer attention aur classification heads mein.",
        howItWorksInternally:
          "`exp(x - m) / sum(exp(x_i - m))` mathematically bilkul exact same probabilities deta hai, lekin `x - m <= 0` hone ki wajah se `exp(...)` kabhi `1.0` se bada nahi hota—isliye zero overflow guarantee rehti hai.",
        detailedExplanation:
          "Vector search mein embeddings ko pehle L2-normalize kar lene se cosine similarity sirf ek dot product (`@`) ban jati hai. Zero-vector par `norm == 0` guard hamesha lagayein.",
        syntaxAndTerminology: [
          "`A @ B` matrix multiply karta hai; `A * B` elementwise multiply.",
          "Shift-invariance: har logit mein se `max(logits)` ghatana.",
        ],
        stepByStepExamples: [
          {
            title: "Overflow-Safe Softmax",
            code: `m = max(logits); exps = [math.exp(x - m) for x in logits]`,
            walkthrough: "Large logits `[1000, 1001]` par bhi finite exact probability milti hai.",
            expectedOutput: "[0.268941, 0.731059]",
          },
        ],
        commonMistakes: [
          {
            mistake: "Zero vector ka cosine similarity nikalte waqt `ZeroDivisionError` crash.",
            fix: "Agar `norm_a == 0` ya `norm_b == 0` ho toh `0.0` return karein.",
          },
        ],
        industryApplications: ["Semantic vector search aur classification confidence heads."],
        interviewRelevance: ["ML screening mein stable softmax derivation aur `@` vs `*` zaroor poocha jata hai."],
        connectionToPrevious: "Lesson 1 ki reductions aur broadcasting ko linear algebra par apply karta hai.",
      },
      exercises: [
        {
          id: "np-v2-ex-cosine",
          kind: "practical_lab",
          difficulty: "independent",
          promptEn:
            "Implement `cosine_similarity(a: list[float], b: list[float]) -> float` returning exact cosine similarity rounded to 4 decimal places. Return `0.0` safely if either vector has zero norm, and raise `ValueError` on mismatched lengths.",
          promptHinglish:
            "`cosine_similarity(a, b)` implement karein (4 decimals rounded): zero-norm par `0.0` return karein aur length mismatch par `ValueError` raise karein.",
          starterCode: `import math\n\ndef cosine_similarity(a: list, b: list) -> float:\n    # Return (a . b) / (||a|| * ||b||) rounded to 4 decimals\n    pass\n`,
          entryFunction: "cosine_similarity",
          language: "python",
          testCases: [
            { id: "npt3", input: "[1, 0, 1], [1, 0, 1]", args: [[1, 0, 1], [1, 0, 1]], expected: 1.0, isHidden: false },
            { id: "npt4", input: "[1, 0], [0, 5]", args: [[1, 0], [0, 5]], expected: 0.0, isHidden: false },
            { id: "npt5", input: "[0, 0], [1, 2]", args: [[0, 0], [1, 2]], expected: 0.0, isHidden: true },
          ],
          explanationEn: "Validate equal lengths first; compute dot sum, squared norms `sqrt(sum(x*x))`, guard zero divisor, and return `round(dot / (na * nb), 4)`.",
          explanationHinglish: "Length mismatch par `ValueError`, zero norm par `0.0`, aur dot product divided by product of L2 norms return karein.",
        },
        {
          id: "np-v2-ex-mcq-2",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "What is the result shape and effect of subtracting `X.mean(axis=1)` (without `keepdims=True`) from a `(4, 4)` matrix `X` in NumPy?",
          promptHinglish: "`(4, 4)` square matrix `X` mein se `X.mean(axis=1)` (`keepdims=True` ke bina) subtract karne par kya bug aata hai?",
          options: [
            "Silent column-wise subtraction because `(4,)` broadcasts along trailing axis 1 instead of axis 0",
            "Raises `ShapeError` immediately",
            "Subtracts row means accurately across axis 1",
            "Transposes `X` automatically before subtracting",
          ],
          correctIndex: 0,
          explanationEn: "Because NumPy aligns from the rightmost axis, a 1D `(4,)` mean vector matches axis 1 of `(4, 4)` and silently subtracts along columns instead of rows!",
          explanationHinglish: "Right alignment ki wajah se `(4,)` silently columns par broadcast ho jata hai—row-wise mean subtract karne ke liye `keepdims=True` `(4, 1)` chahiye.",
        },
        {
          id: "np-v2-ex-mcq-3",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "Why do production Softmax implementations compute `exp(x - max(x))` before dividing by the sum?",
          promptHinglish: "Production Softmax mein `exp(x)` se pehle `x - max(x)` kyon kiya jata hai?",
          options: [
            "To sort output probabilities in ascending order",
            "To double the temperature of logits",
            "Because exponents stay <= 0, preventing `inf` float64 overflow while yielding exact same ratios",
            "To avoid normalizing denominator sums",
          ],
          correctIndex: 2,
          explanationEn: "Factoring out `e^max` cancels identically in numerator and denominator while clamping every exponent `<= 0`.",
          explanationHinglish: "`e^max` numerator-denominator mein cancel ho jata hai aur `exp(x - max) <= 1` rehta hai jisse overflow nahi hota.",
        },
      ],
    },
  ],
  projects: [
    {
      id: "proj-numpy-ranker",
      skillSlug: "numpy",
      title: "Stable Vector Similarity & Min-Max Matrix Normalizer",
      difficulty: "intermediate",
      problemStatement:
        "Implement `normalize_and_score_candidates(vectors: list[list[float]], query: list[float]) -> list[float]` that validates dimensions, skips or guards zero-norm rows cleanly, computes cosine similarity between each row and `query`, and returns scores rounded to 4 decimals.",
      acceptanceCriteria: [
        "Raise `ValueError` if any row length mismatches `len(query)`.",
        "Return `0.0` cleanly whenever a row or query has zero Euclidean norm (no ZeroDivisionError / NaN).",
        "Compute exact cosine scores rounded to 4 decimal places preserving input row order.",
      ],
      starterTemplate: `import math\n\ndef normalize_and_score_candidates(vectors: list, query: list) -> list:\n    # Return cosine similarity score per candidate row against query\n    pass\n`,
      verificationType: "code_tests",
      automatedChecks: [
        { id: "nchk-math", label: "Uses Euclidean norm calculation", patternOrExpectation: "math.sqrt" },
        { id: "nchk-guard", label: "Raises ValueError on dim mismatch", patternOrExpectation: "ValueError" },
      ],
      publicationStatus: "published",
      rubric: [
        { id: "nr1", criterion: "Exact Cosine Computation", maxPoints: 45, evidenceRequirement: "Matches dot/(||u||*||v||) rounded to 4 decimals." },
        { id: "nr2", criterion: "Zero-Norm & Empty Guards", maxPoints: 35, evidenceRequirement: "Zero vectors score `0.0` without dividing by zero." },
        { id: "nr3", criterion: "Dimension Contract Validation", maxPoints: 20, evidenceRequirement: "Mismatched dimensions fail loudly via `ValueError`." },
      ],
    },
  ],
  finalAssessmentQuestionIds: ["np-v2-ex-mcq-1", "np-v2-ex-mcq-2", "np-v2-ex-mcq-3"],
};
