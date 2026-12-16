/**
 * lib/skills/v2/packages/java-package.ts
 *
 * Production Batch 1 Curriculum Package: Java (JVM, OOP & Collections)
 * Grounded strictly in OpenJDK Dev.java & Java SE 21 documentation.
 */

import { FullSkillPackage } from "../types";
import { getSkillBySlug } from "../catalog";
import { getVerifiedSourcesForSkill } from "../source-registry";

const javaSkill = getSkillBySlug("java")!;
const javaSources = getVerifiedSourcesForSkill("java");

export const JAVA_SKILL_PACKAGE: FullSkillPackage = {
  skill: javaSkill,
  sources: javaSources,
  lessons: [
    {
      id: "java-v2-lesson-1",
      skillSlug: "java",
      moduleId: "java-mod-1",
      moduleTitle: "JVM Memory, String Pool & Equality Contracts",
      slug: "jvm-strings-and-equality",
      title: "JVM Stack vs Heap, String Immutability & equals() vs ==",
      order: 1,
      practiceMode: "code_runner",
      prerequisites: [],
      estimatedMinutes: 25,
      sourceIds: ["src-java-dev-learn", "src-java-se-spec"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "Java compiles source `.java` files into platform-independent bytecode `.class` executed by the JVM, splitting local primitive variables/object references onto thread stacks while storing object instances on the garbage-collected heap.",
        whyItMatters:
          "Using `==` on `String` objects or Integer wrappers (`Integer.valueOf(200)`) passes unit tests by accident under JVM caching (`-128..127` / String literals) and fails catastrophically on user input in production.",
        whereUsed:
          "Spring Boot REST DTO validation, authentication token comparison, HashMap lookups, and cache keys.",
        howItWorksInternally:
          "String literals live inside the JVM String Constant Pool on the heap. Calling `new String(\"hi\")` forces a distinct heap allocation outside literal reuse, so `a == b` compares memory references rather than characters. Because `String` stores characters inside an immutable `private final byte[]`, concatenating inside loops allocates O(n²) intermediate arrays—use `StringBuilder` for O(n) assembly.",
        detailedExplanation:
          "Whenever two objects are logically equal (`a.equals(b)` is `true`), their `hashCode()` MUST also be equal. Violating this contract breaks `HashSet`, `HashMap`, and caching decorators silently: you can insert a key and immediately fail to find it. Always prefer `Objects.equals(a, b)` to avoid `NullPointerException`, and override both `equals` and `hashCode` together (or use Java `record` types).",
        syntaxAndTerminology: [
          "`==` checks primitive bit equality or reference identity; `.equals()` checks logical content.",
          "`Objects.equals(s1, s2)` safely handles `null` on either operand.",
          "`StringBuilder` provides amortized O(n) string concatenation inside loops.",
        ],
        stepByStepExamples: [
          {
            title: "Safe Null-Guard Normalization & Palindrome Check in O(n)",
            code: `public class Solution {\n    public static boolean isCleanPalindrome(String raw) {\n        if (raw == null) return false;\n        int l = 0, r = raw.length() - 1;\n        while (l < r) {\n            char cl = Character.toLowerCase(raw.charAt(l));\n            char cr = Character.toLowerCase(raw.charAt(r));\n            if (!Character.isLetterOrDigit(cl)) { l++; continue; }\n            if (!Character.isLetterOrDigit(cr)) { r--; continue; }\n            if (cl != cr) return false;\n            l++; r--;\n        }\n        return true;\n    }\n}`,
            walkthrough: "Scans indices directly on `String` with zero heap string allocations (`O(1)` extra memory).",
            expectedOutput: "true for \"Race car!\"",
          },
        ],
        visualDiagramAscii: `Thread Stack                    JVM Heap\n  String s1 (ref) -------------> [\"cognalyze\"] (String Pool)\n  String s2 (ref) -------------> new String(\"cognalyze\") (Separate Heap Obj)\n  s1 == s2  --> false (different refs)   |   s1.equals(s2) --> true`,
        commonMistakes: [
          {
            mistake: "Comparing strings with `userInput == \"ADMIN\"`.",
            fix: "Use `\"ADMIN\".equals(userInput)` or `Objects.equals(...)`.",
          },
          {
            mistake: "Concatenating `result += line` inside a 10,000-iteration loop.",
            fix: "Use `StringBuilder sb = new StringBuilder(); sb.append(line);`.",
          },
        ],
        industryApplications: ["High-throughput JSON/CSV formatters and REST controller guards."],
        interviewRelevance: ["Top Core Java screening question: String Pool, `equals`/`hashCode`, and `StringBuilder`."],
        connectionToPrevious: "Establishes memory & equality semantics required for Java Collections.",
      },
      hinglish: {
        whatIsIt:
          "Java `.java` code ko bytecode mein compile karta hai jo JVM par chalta hai: local variables aur references thread Stack par rehte hain jabki objects Heap par store hote hain.",
        whyItMatters:
          "Production mein `String` ya `Integer` ko `==` se compare karna sabse bada hidden bug hai—chhoti values (`-128..127` / literals) cache hone ki wajah se local par pass ho jati hain par production input par fail hoti hain.",
        whereUsed:
          "Spring Boot APIs, token validation, HashMap keys aur parsing logic mein.",
        howItWorksInternally:
          "String literals JVM ke String Pool mein share hote hain, jabki `new String(...)` ya runtime concatenation alag Heap object banata hai. `String` immutable hoti hai, isliye loop mein `+` karne par har step par naya array allocate hota hai (O(n²)). Loop mein hamesha `StringBuilder` use karein.",
        detailedExplanation:
          "Java mein agar do objects ke liye `a.equals(b)` true hai toh unka `hashCode()` bhi strictly equal hona chahiye—warna `HashMap` / `HashSet` mein rakhi keys wapas nahi milti. Null-safety ke liye `Objects.equals(a, b)` ya `\"ADMIN\".equals(role)` pattern follow karein.",
        syntaxAndTerminology: [
          "`==`: primitives ki value ya objects ka memory address compare karta hai.",
          "`.equals()`: actual logical equality check karta hai.",
          "`StringBuilder`: loop concatenation ko O(n²) se O(n) banata hai.",
        ],
        stepByStepExamples: [
          {
            title: "O(1) Space Character-Index Palindrome Check",
            code: `if (raw == null) return false;\nint l = 0, r = raw.length() - 1;\n// compare lowercase alphanumeric chars in-place`,
            walkthrough: "Extra Strings banaye bina two-pointers se O(n) time mein verify karta hai.",
            expectedOutput: "true for \"Race car!\"",
          },
        ],
        commonMistakes: [
          {
            mistake: "`str == \"YES\"` likhna.",
            fix: "`\"YES\".equals(str)` use karein.",
          },
        ],
        industryApplications: ["Memory-efficient log parsers aur backend request guards."],
        interviewRelevance: ["Core Java interviews mein String Pool aur `equals`/`hashCode` contract zaroor poocha jata hai."],
        connectionToPrevious: "Collections Framework ke `HashMap` bucket mechanics samajhne ka base hai.",
      },
      exercises: [
        {
          id: "java-v2-ex-code-1",
          kind: "guided_coding",
          difficulty: "guided",
          promptEn:
            "Write `public static int countUniqueWords(String text)` splitting whitespace tokens case-insensitively without crashing on null or extra spaces.",
          promptHinglish:
            "`public static int countUniqueWords(String text)` likho jo case-insensitive unique words count kare aur null ya blank input ko safely handle kare.",
          starterCode: `import java.util.*;\n\npublic class Solution {\n    public static int countUniqueWords(String text) {\n        // Return count of unique non-empty lowercase tokens\n        return 0;\n    }\n}\n`,
          entryFunction: "countUniqueWords",
          language: "java",
          testCases: [
            { id: "jt1", input: "\"Java java  Spring\"", args: ["Java java  Spring"], expected: 2, isHidden: false },
            { id: "jt2", input: "\"   \"", args: ["   "], expected: 0, isHidden: true },
          ],
          explanationEn: "Check `text == null || text.trim().isEmpty()`, split on `\\\\s+`, lowercase each token into a `HashSet<String>`, and return `set.size()`.",
          explanationHinglish: "`text == null || text.trim().isEmpty()` guard lagayein, `\\\\s+` par split karke `HashSet<String>` mein add karein.",
        },
        {
          id: "java-v2-ex-mcq-1",
          kind: "assessment_mcq",
          difficulty: "beginner",
          promptEn: "What is true about `String a = new String(\"cog\"); String b = \"cog\";` in Java?",
          promptHinglish: "Java mein `String a = new String(\"cog\"); String b = \"cog\";` ke baare mein kya sahi hai?",
          options: [
            "`a == b` is true and `a.equals(b)` is false",
            "`a == b` is false and `a.equals(b)` is true",
            "Both `a == b` and `a.equals(b)` are true",
            "Java rejects `new String(...)` at compile time",
          ],
          correctIndex: 1,
          explanationEn: "`new String(\"cog\")` allocates a separate heap object outside literal interning, so `a == b` is false while `a.equals(b)` compares characters and returns true.",
          explanationHinglish: "`new String(...)` alag Heap object banata hai isliye reference check `a == b` false hota hai, jabki character comparison `.equals()` true deta hai.",
        },
      ],
    },
    {
      id: "java-v2-lesson-2",
      skillSlug: "java",
      moduleId: "java-mod-2",
      moduleTitle: "Collections Internals, Generics & Streams",
      slug: "collections-and-generics",
      title: "ArrayList, HashMap Treeification, Generics & Exception Discipline",
      order: 2,
      practiceMode: "code_runner",
      prerequisites: ["jvm-strings-and-equality"],
      estimatedMinutes: 30,
      sourceIds: ["src-java-dev-learn", "src-java-se-spec"],
      publicationStatus: "published",
      en: {
        whatIsIt:
          "The Java Collections Framework unifies dynamic arrays (`ArrayList`), hash maps (`HashMap`), ordered maps (`TreeMap`), and queues (`ArrayDeque`) behind generic interfaces (`List<T>`, `Map<K, V>`, `Set<T>`).",
        whyItMatters:
          "Choosing `LinkedList` over `ArrayList` or mutating a list inside a `for-each` loop degrades cache locality or throws `ConcurrentModificationException` in live traffic.",
        whereUsed:
          "Service-layer caching, frequency maps, priority scheduling, and DTO batch transformations.",
        howItWorksInternally:
          "`HashMap` hashes keys (`hash ^ (hash >>> 16)`), indexes into a power-of-two bucket table, and since Java 8 converts buckets exceeding `TREEIFY_THRESHOLD = 8` into balanced Red-Black trees—guaranteeing O(log n) worst-case lookup even under hash collisions. `ArrayDeque` uses a contiguous circular buffer without node allocations, outperforming `LinkedList` and legacy `Stack`.",
        detailedExplanation:
          "Always program to interface types (`Map<String, Integer> map = new HashMap<>()`) rather than concrete implementations. Never swallow exceptions (`catch (Exception e) {}`); propagate meaningful unchecked domain exceptions or checked contracts cleanly, and remove items during iteration safely using `Iterator.remove()` or `removeIf(...)`.",
        syntaxAndTerminology: [
          "`Map.getOrDefault(k, 0)` & `merge(k, 1, Integer::sum)` prevent null-unboxing NPEs.",
          "`List.of(...)` creates an unmodifiable list (attempting `.add()` throws `UnsupportedOperationException`).",
          "`ArrayDeque<T>` is the standard non-synchronized Stack/Queue implementation in Java.",
        ],
        stepByStepExamples: [
          {
            title: "Clean Frequency Ranking with HashMap",
            code: `Map<String, Integer> freq = new HashMap<>();\nfor (String k : keys) {\n    freq.merge(k, 1, Integer::sum);\n}`,
            walkthrough: "`merge` atomically initializes `1` or adds to the existing boxed `Integer` cleanly.",
            expectedOutput: "Count per distinct key in O(n) amortized time",
          },
        ],
        commonMistakes: [
          {
            mistake: "Calling `list.remove(i)` inside an enhanced `for (T item : list)` loop.",
            fix: "Use `list.removeIf(predicate)` or explicit `Iterator<T>.remove()`.",
          },
        ],
        industryApplications: ["In-memory aggregations and Spring Boot service caches."],
        interviewRelevance: ["HashMap resize factor (`0.75`), Java 8 Red-Black tree buckets, and fail-fast iterators."],
        connectionToPrevious: "Directly depends on valid `equals()`/`hashCode()` contracts from Lesson 1.",
      },
      hinglish: {
        whatIsIt:
          "Java Collections Framework `List<T>`, `Map<K,V>` aur `Set<T>` interfaces ke zariye `ArrayList`, `HashMap`, `TreeMap` aur `ArrayDeque` jaise fast containers deta hai.",
        whyItMatters:
          "Galat collection choose karne (`LinkedList` vs `ArrayList`) ya `for-each` loop ke andar list delete karne se cache misses aur `ConcurrentModificationException` crash hote hain.",
        whereUsed:
          "Service aggregations, rate counters, queues aur caching layers mein.",
        howItWorksInternally:
          "Java 8 ke baad se `HashMap` bucket mein agar 8 se zyada colliding entries aa jayein toh linked list ko Red-Black Tree mein convert karta hai (treeification), jisse worst-case bhi O(log n) rehta hai.",
        detailedExplanation:
          "Hamesha interface reference (`Map<String, Integer>`) prefer karein. Iteration mein element hatane ke liye `list.removeIf(...)` use karein aur Stack/Queue ke liye `LinkedList` ke bajaye `ArrayDeque` use karein.",
        syntaxAndTerminology: [
          "`freq.merge(k, 1, Integer::sum)` clean null-safe increment pattern hai.",
          "Fail-fast iterator collection ki structural modification pakad kar exception throw karta hai.",
        ],
        stepByStepExamples: [
          {
            title: "Frequency Map with merge()",
            code: `Map<String, Integer> freq = new HashMap<>();\nfor (String k : keys) freq.merge(k, 1, Integer::sum);`,
            walkthrough: "Bina `containsKey` boilerplate ke clean O(n) frequency count banta hai.",
            expectedOutput: "Count per key",
          },
        ],
        commonMistakes: [
          {
            mistake: "`for-each` loop ke andar `map.remove(k)` call karna.",
            fix: "`map.entrySet().removeIf(...)` use karein.",
          },
        ],
        industryApplications: ["Enterprise Java microservices aur batch processors."],
        interviewRelevance: ["Java 8 HashMap treeification aur `modCount` fail-fast semantics favorite interview topics hain."],
        connectionToPrevious: "Lesson 1 ke `equals()`/`hashCode()` rules yahan HashMap buckets ko drive karte hain.",
      },
      exercises: [
        {
          id: "java-v2-ex-mcq-2",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "In Java 8+, what happens inside a single `HashMap` bucket if hash collisions grow past the treeify threshold (default 8) with capacity >= 64?",
          promptHinglish: "Java 8+ mein agar ek hi `HashMap` bucket mein 8 se zyada collisions ho jayein (capacity >= 64), toh kya hota hai?",
          options: [
            "The bucket's linked nodes convert into a balanced Red-Black tree for O(log n) lookup",
            "HashMap raises `HashCollisionException` immediately",
            "HashMap silently drops older entries in that bucket",
            "Every key in the bucket is converted to `String` automatically",
          ],
          correctIndex: 0,
          explanationEn: "Java 8's `HashMap` treeifies crowded buckets into Red-Black trees so pathological hash collisions degrade to O(log n) instead of O(n).",
          explanationHinglish: "Java 8+ bucket ki linked list ko balanced Red-Black Tree bana deta hai taaki worst-case lookup O(log n) rahe.",
        },
        {
          id: "java-v2-ex-mcq-3",
          kind: "assessment_mcq",
          difficulty: "intermediate",
          promptEn: "Which collection should you prefer in modern single-threaded Java code for a LIFO Stack?",
          promptHinglish: "Modern Java code mein single-threaded LIFO Stack ke liye kaunsi class prefer karni chahiye?",
          options: [
            "`java.util.Vector`",
            "`java.util.Stack`",
            "`java.util.ArrayDeque`",
            "`java.util.LinkedList`",
          ],
          correctIndex: 2,
          explanationEn: "`ArrayDeque` avoids `Stack`/`Vector` synchronization lock overhead and `LinkedList` node pointer overhead via a cache-friendly circular array.",
          explanationHinglish: "`ArrayDeque` bina lock overhead aur extra node allocation ke fast circular buffer par chalta hai.",
        },
      ],
    },
  ],
  projects: [
    {
      id: "proj-java-ledger",
      skillSlug: "java",
      title: "Immutable Transaction Ledger Validator",
      difficulty: "intermediate",
      problemStatement:
        "Design a Java `LedgerValidator` utility validating double-entry ledger batches, guarding against negative amounts, null IDs, and duplicate `idempotencyKey` submissions while summarizing balances accurately.",
      acceptanceCriteria: [
        "Use exact integer cents (`long`) instead of binary `double` floating-point for currency math.",
        "Reject duplicate `idempotencyKey` records cleanly using a `Set<String>` without modifying balanced ledger state.",
        "Compare string statuses safely using `.equals(...)` rather than `==`.",
      ],
      starterTemplate: `import java.util.*;\n\npublic class LedgerValidator {\n    public static Map<String, Long> computeBalances(List<String[]> entries) {\n        // entry = {idempotencyKey, accountId, amountCentsStr}\n        return new HashMap<>();\n    }\n}\n`,
      verificationType: "code_tests",
      automatedChecks: [
        { id: "jchk-idemp", label: "Tracks idempotency keys cleanly", patternOrExpectation: "Set" },
        { id: "jchk-long", label: "Avoids floating point currency drift", patternOrExpectation: "long" },
      ],
      publicationStatus: "published",
      rubric: [
        { id: "jr1", criterion: "Exact Cents & Overflow Guard", maxPoints: 40, evidenceRequirement: "Uses `long` / `Math.addExact` cleanly without `double` money math." },
        { id: "jr2", criterion: "Idempotency Deduplication", maxPoints: 35, evidenceRequirement: "Skips duplicate keys accurately via `HashSet`." },
        { id: "jr3", criterion: "Null & String Safety", maxPoints: 25, evidenceRequirement: "Safely handles null/blank account IDs with `.equals` / `trim().isEmpty()`." },
      ],
    },
  ],
  finalAssessmentQuestionIds: ["java-v2-ex-mcq-1", "java-v2-ex-mcq-2", "java-v2-ex-mcq-3"],
};
