"use client";
import {BadgeCheck} from "lucide-react";
import {useI18n} from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import {Certificates,type TP} from "@/components/eid/PersonRecord";

export default function Page(){
  const {t}=useI18n();
  const T:TP["T"]=(k,v)=>t(k,v);
  return <div className="space-y-6"><PageHeader icon={<BadgeCheck className="w-5 h-5"/>} title={t("profile.eid.tab.certificates")} subtitle={t("profile.eid.lede")} />
    <div className="profile"><Certificates T={T}/></div>
  </div>;
}
