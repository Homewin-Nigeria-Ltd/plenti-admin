import { redirect } from "next/navigation";

export const metadata = {
  title: "System Configuration",
};

export default function ConfigurationPage() {
  redirect("/configuration/account");
}
