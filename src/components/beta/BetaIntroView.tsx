"use client";

import Link from "next/link";
import React from "react";
import { ArrowRight, Award, BookOpen, Lock, MessageSquarePlus, Trees, Users } from "lucide-react";

import f from "@/components/feedback/Feedback.module.css";

export default function BetaIntroView() {
  return (
    <div className={f.betaRoot}>
      <header className={f.headerBlock}>
        <span className={f.eyebrowPill}>Early Access · Public Beta</span>
        <h1 className={f.title}>A little closer to the Quran, every day.</h1>
        <p className={f.subtitle}>
          Safh is an intentional Quran memorisation and revision workspace. Explore directly as
          a guest with no account required, or optionally connect Quran ID when ready.
        </p>

        <div className={f.ctaRow} style={{ marginTop: 8 }}>
          <Link href="/today" className={f.submitBtn}>
            <span>Explore Safh</span>
            <ArrowRight size={16} />
          </Link>
          <Link href="/feedback" className={f.secondaryLink}>
            <MessageSquarePlus size={15} />
            <span>Share Feedback</span>
          </Link>
        </div>
      </header>

      <section aria-label="Core Safh experiences" className={f.pillarGrid}>
        <article className={f.pillarCard}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--accent-primary)" }}>
            <BookOpen size={18} />
            <h2 className={f.pillarTitle}>Quran learning and memorisation</h2>
          </div>
          <p className={f.pillarBody}>
            Read authentic Uthmani or IndoPak script with word-by-word audio, live tafsir and
            hadith context, progressive recall masking, and spaced repetition.
          </p>
        </article>

        <article className={f.pillarCard}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--accent-primary)" }}>
            <Award size={18} />
            <h2 className={f.pillarTitle}>Memory practice and revision</h2>
          </div>
          <p className={f.pillarBody}>
            Focused interactive exercises help strengthen ayah transitions and mutashabihat while
            keeping recognition, assisted cues, and independent recall distinct.
          </p>
        </article>

        <article className={f.pillarCard}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--accent-primary)" }}>
            <Trees size={18} />
            <h2 className={f.pillarTitle}>Daily botanical growth</h2>
          </div>
          <p className={f.pillarBody}>
            One seed, one daily tree. Consistent Quran study, listening, and Dhikr nurture today&apos;s
            sanctuary tree calmly into your long-term forest.
          </p>
        </article>

        <article className={f.pillarCard}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--accent-primary)" }}>
            <Users size={18} />
            <h2 className={f.pillarTitle}>Cooperative Quran journeys</h2>
          </div>
          <p className={f.pillarBody}>
            Join private, invitation-only Khatam and Learning Circles with friends or family—built
            for companionship without public leaderboards or pressure.
          </p>
        </article>
      </section>

      <section className={f.privacyNote} aria-label="Beta privacy and research disclosure">
        <Lock size={15} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>Guest exploration &amp; research privacy:</strong> Local Hifz records, personal
          notes, and tree intentions stay strictly in your browser unless you voluntarily submit
          feedback. There are zero automatic feedback popups or interruptions during Quran reading.
        </div>
      </section>
    </div>
  );
}
