import { loadData } from "../../lib/googleSheets";
import DashboardClient from "../DashboardClient";

export default async function Page() {
  const data = await loadData();
  return <DashboardClient sellers={data.sellers} preopps={data.preopps} source={data.source} view="configuracion" />;
}
