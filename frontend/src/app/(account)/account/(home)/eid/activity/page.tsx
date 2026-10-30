"use client";
import {Activity} from "lucide-react";
import {useI18n} from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import {ActivityList,type TP} from "@/components/eid/PersonRecord";

export default function Page(){
  const {t}=useI18n();
  const T:TP["T"]=(k,v)=>t(k,v);
  return <div className="space-y-6"><PageHeader icon={<Activity className="w-5 h-5"/>} title={t("profile.eid.tab.activity")} subtitle={t("profile.eid.lede")} />
    <div className="profile"><ActivityList T={T}/></div>
  </div>;
}
