"use client";

import React from "react";
import { Eye, X } from "lucide-react";
import { FullSkillPackage, SkillSourceRecord } from "@/lib/skills/v2/types";
import UniversalSkillWorkspace from "@/components/skills/v2/UniversalSkillWorkspace";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  previewPackage: FullSkillPackage;
  sources: SkillSourceRecord[];
}

export default function StudentPreviewModal({
  isOpen,
  onClose,
  previewPackage,
  sources,
}: Props) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex flex-col">
      <div className="bg-white border-b border-[#E4E1DA] px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#162A43]">
          <Eye className="w-4 h-4 text-[#7C3AED]" />
          Student Preview — {previewPackage.skill.title} ({previewPackage.lessons.length} lessons)
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1.5 rounded-lg border border-[#E4E1DA] bg-[#FAF9F6] text-xs font-bold text-[#162A43] inline-flex items-center gap-1 hover:border-[#7C3AED]"
        >
          <X className="w-3.5 h-3.5" /> Close Preview
        </button>
      </div>

      <div className="flex-1 overflow-y-auto bg-[#F6F5F1] p-4 sm:p-6">
        <UniversalSkillWorkspace
          skillPackage={previewPackage}
          sources={sources}
          candidateId=""
          previewMode={true}
        />
      </div>
    </div>
  );
}
