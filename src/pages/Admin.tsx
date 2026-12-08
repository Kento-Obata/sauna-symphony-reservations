import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PlusCircle, LogOut } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminReservationDialog } from "@/components/admin/AdminReservationDialog";
import { AdminSearchBar } from "@/components/admin/AdminSearchBar";
import { AdminCalendar } from "@/components/admin/AdminCalendar";
import { AdminUpcomingReservations } from "@/components/admin/AdminUpcomingReservations";
import { AdminSearchResults } from "@/components/admin/AdminSearchResults";
import { ShopClosureManager } from "@/components/admin/ShopClosureManager";
import { PriceSettingsManager } from "@/components/admin/PriceSettingsManager";
import { OptionManager } from "@/components/admin/OptionManager";
import { AvailabilityTextGenerator } from "@/components/admin/AvailabilityTextGenerator";
import { CustomerManagement } from "@/components/admin/CustomerManagement";
import { DailyTimeSlotManager } from "@/components/admin/DailyTimeSlotManager";
import { TimeSlotPatternManager } from "@/components/admin/TimeSlotPatternManager";
import { EventManager } from "@/components/admin/EventManager";
import { EventTabBoard } from "@/components/eventTabs/EventTabBoard";
import { WorkManagement } from "@/components/work/admin/WorkManagement";
import { HerbManagement } from "@/components/admin/herbs/HerbManagement";
import { AgentAccessManager } from "@/components/admin/agent/AgentAccessManager";
import { HygieneManual } from "@/components/admin/manual/HygieneManual";
import { useAdminReservations } from "@/hooks/useAdminReservations";
import { ADMIN_SEARCH_LIMIT, useAdminReservationSearch } from "@/hooks/useAdminReservationSearch";

const Admin = () => {
  const [showNewReservationDialog, setShowNewReservationDialog] = useState(false);
  const { data: reservations } = useAdminReservations();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const navigate = useNavigate();
  const [nameQuery, setNameQuery] = useState("");
  const [phoneQuery, setPhoneQuery] = useState("");
  const [dateQuery, setDateQuery] = useState<Date | undefined>(undefined);
  const [activeTab, setActiveTab] = useState("reservations");
  const [selectedUserKey, setSelectedUserKey] = useState<string | null>(null);

  const hasSearchQuery = Boolean(nameQuery || phoneQuery || dateQuery);
  // 検索は過去日も対象にするためサーバ側で実行する(一覧は今日以降しか保持していない)
  const { data: searchResults, isSearching } = useAdminReservationSearch({
    name: nameQuery,
    phone: phoneQuery,
    date: dateQuery ? format(dateQuery, "yyyy-MM-dd") : undefined,
  });

  const handleNewReservation = () => {
    setSelectedDate(new Date());
    setShowNewReservationDialog(true);
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      toast.success("ログアウトしました");
      navigate("/admin/login");
    } catch (error) {
      console.error("Error logging out:", error);
      toast.error("ログアウトに失敗しました");
    }
  };

  const handleClearFilters = () => {
    setNameQuery("");
    setPhoneQuery("");
    setDateQuery(undefined);
  };

  const handleStatusChange = async (id: string, status: string, isConfirmed = true) => {
    try {
      // 支払い済み(Square事前決済)の予約は返金を伴うため、直接UPDATEではなく
      // admin-cancel-reservation(返金 + 顧客通知)を経由する
      const target =
        reservations?.find((r) => r.id === id) ?? searchResults?.find((r) => r.id === id);
      if (target?.payment_status === "paid") {
        if (status !== "cancelled") {
          toast.error("事前決済済みの予約はキャンセル(自動返金)のみ操作できます");
          return;
        }
        const { data, error } = await supabase.functions.invoke("admin-cancel-reservation", {
          body: { reservationId: id },
        });
        if (error) {
          const context = (error as { context?: Response })?.context;
          let message: string | null = null;
          if (context && typeof context.json === "function") {
            try {
              const body = await context.clone().json();
              if (typeof body?.error === "string") message = body.error;
            } catch { /* ignore */ }
          }
          throw new Error(message || "キャンセルに失敗しました");
        }
        if (data?.error) throw new Error(data.error);
        toast.success(
          data?.refunded
            ? "予約をキャンセルし、全額返金しました"
            : "予約をキャンセルしました",
        );
        return;
      }

      const { error } = await supabase
        .from("reservations")
        .update({
          status,
          is_confirmed: isConfirmed
        })
        .eq("id", id);

      if (error) throw error;
      toast.success("予約状態を更新しました");
    } catch (error) {
      console.error("Error updating reservation:", error);
      toast.error(error instanceof Error && error.message ? error.message : "予約状態の更新に失敗しました");
    }
  };

  const handleCustomerDetailClick = (userKey: string) => {
    setSelectedUserKey(userKey);
    setActiveTab("customers");
  };

  const upcomingReservations = reservations?.filter(
    (reservation) => reservation.status !== "cancelled" && 
    new Date(reservation.date) >= new Date(new Date().setHours(0, 0, 0, 0))
  ).sort((a, b) => {
    const dateComparison = a.date.localeCompare(b.date);
    if (dateComparison !== 0) return dateComparison;
    const timeSlotOrder = { morning: 0, afternoon: 1, evening: 2 };
    return timeSlotOrder[a.time_slot] - timeSlotOrder[b.time_slot];
  });

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">管理者画面</h1>
        <div className="flex gap-4">
          <Button 
            onClick={handleNewReservation}
            className="flex items-center gap-2"
          >
            <PlusCircle className="h-4 w-4" />
            新規予約
          </Button>
          <Button 
            variant="outline"
            onClick={handleLogout}
            className="flex items-center gap-2"
          >
            <LogOut className="h-4 w-4" />
            ログアウト
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid h-auto w-full grid-cols-5 md:grid-cols-9">
          <TabsTrigger value="reservations">予約管理</TabsTrigger>
          <TabsTrigger value="herbs">ハーブ</TabsTrigger>
          <TabsTrigger value="customers">顧客管理</TabsTrigger>
          <TabsTrigger value="events">イベント</TabsTrigger>
          <TabsTrigger value="availability">空き状況</TabsTrigger>
          <TabsTrigger value="closures">休業管理</TabsTrigger>
          <TabsTrigger value="work">作業管理</TabsTrigger>
          <TabsTrigger value="manual">手引書</TabsTrigger>
          <TabsTrigger value="settings">設定</TabsTrigger>
        </TabsList>

        <TabsContent value="reservations" className="space-y-6">
          <AdminSearchBar
            nameQuery={nameQuery}
            setNameQuery={setNameQuery}
            phoneQuery={phoneQuery}
            setPhoneQuery={setPhoneQuery}
            dateQuery={dateQuery}
            setDateQuery={setDateQuery}
            onClearFilters={handleClearFilters}
          />

          {hasSearchQuery && (
            <div className="mb-8">
              <AdminSearchResults
                reservations={searchResults || []}
                isLoading={isSearching}
                isTruncated={(searchResults?.length ?? 0) >= ADMIN_SEARCH_LIMIT}
                onStatusChange={handleStatusChange}
                onCustomerDetailClick={handleCustomerDetailClick}
              />
            </div>
          )}

          <div className="grid lg:grid-cols-3 gap-8 mb-8">
            <div className="lg:col-span-2">
              <AdminCalendar
                onDateSelect={setSelectedDate}
                onCustomerDetailClick={handleCustomerDetailClick}
              />
            </div>
            <div>
              <AdminUpcomingReservations 
                reservations={upcomingReservations}
                onStatusChange={handleStatusChange}
                onCustomerDetailClick={handleCustomerDetailClick}
              />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="herbs" className="space-y-6">
          <HerbManagement />
        </TabsContent>

        <TabsContent value="customers" className="space-y-6">
          <CustomerManagement 
            initialUserKey={selectedUserKey}
            onUserKeyChange={setSelectedUserKey}
          />
        </TabsContent>

        <TabsContent value="events" className="space-y-6">
          <details className="rounded-lg border bg-card p-4">
            <summary className="cursor-pointer font-semibold">当日のオプション記録・会計</summary>
            <div className="mx-auto mt-4 max-w-lg">
              <EventTabBoard token={null} />
            </div>
          </details>
          <EventManager />
        </TabsContent>

        <TabsContent value="availability" className="space-y-6">
          <AvailabilityTextGenerator />
        </TabsContent>

        <TabsContent value="closures" className="space-y-6">
          <ShopClosureManager />
        </TabsContent>

        <TabsContent value="work" className="space-y-6">
          <WorkManagement />
        </TabsContent>

        <TabsContent value="manual" className="space-y-6">
          <HygieneManual />
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <div className="space-y-8">
            <PriceSettingsManager />
            <OptionManager />
            <TimeSlotPatternManager />
            <DailyTimeSlotManager />
            <AgentAccessManager />
          </div>
        </TabsContent>
      </Tabs>

      <AdminReservationDialog
        open={showNewReservationDialog}
        onOpenChange={setShowNewReservationDialog}
        defaultDate={selectedDate}
      />
    </div>
  );
};

export default Admin;
