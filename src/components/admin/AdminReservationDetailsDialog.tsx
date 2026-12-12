import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Reservation, TimeSlot } from "@/types/reservation";
import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { ReservationDateSelect } from "./reservation-details/ReservationDateSelect";
import { ReservationTimeSelect } from "./reservation-details/ReservationTimeSelect";
import { ReservationMemoEditor } from "./ReservationMemoEditor";
import { AdminHerbEditor } from "./herbs/AdminHerbEditor";
import { AdminGuestBreakdownEditor } from "./AdminGuestBreakdownEditor";
import { asksGuestBreakdown, guestBreakdownQueryKey } from "@/utils/guestBreakdown";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { XCircle, List, Plus, Minus, Trash, User, MessageSquare } from "lucide-react";
import { formatPrice } from "@/utils/priceCalculations";
import { Option } from "@/types/option";

interface AdminReservationDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reservation: Reservation | null;
  onCustomerDetailClick?: (userKey: string) => void;
}

export const AdminReservationDetailsDialog = ({
  open,
  onOpenChange,
  reservation,
  onCustomerDetailClick,
}: AdminReservationDetailsDialogProps) => {
  const queryClient = useQueryClient();
  const [guestName, setGuestName] = useState("");
  const [guestCount, setGuestCount] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [timeSlot, setTimeSlot] = useState<TimeSlot>("morning");
  const [date, setDate] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [reservationOptions, setReservationOptions] = useState<{option: Option, quantity: number, total_price?: number}[]>([]);
  const [basePrice, setBasePrice] = useState(0);
  const [totalPrice, setTotalPrice] = useState(0);
  const [availableOptions, setAvailableOptions] = useState<Option[]>([]);
  // basePrice はオプション取得完了後にしか正しく計算できない。読込前に
  // totalPrice を再計算すると 0 円になり、そのまま保存すると DB を壊す
  // (2026-08-26 に実際に発生)ため、読込完了を明示的に追跡する
  const [optionsLoaded, setOptionsLoaded] = useState(false);
  const [optionsDirty, setOptionsDirty] = useState(false);
  const [priceDirty, setPriceDirty] = useState(false);

  // Fetch all available options
  useEffect(() => {
    const fetchAvailableOptions = async () => {
      const { data, error } = await supabase
        .from("options")
        .select("*")
        .eq("is_active", true);
      
      if (error) {
        console.error("Error fetching available options:", error);
      } else if (data) {
        setAvailableOptions(data);
      }
    };

    fetchAvailableOptions();
  }, []);

  useEffect(() => {
    if (reservation) {
      setGuestName(reservation.guest_name);
      setGuestCount(reservation.guest_count.toString());
      setPhone(reservation.phone);
      setEmail(reservation.email || "");
      setTimeSlot(reservation.time_slot);
      setDate(reservation.date);
      setTotalPrice(reservation.total_price);
      setOptionsLoaded(false);
      setOptionsDirty(false);
      setPriceDirty(false);
      fetchReservationOptions(reservation.id);
    }
  }, [reservation]);

  const fetchReservationOptions = async (reservationId: string) => {
    try {
      console.log("Fetching options for reservation ID:", reservationId);
      
      const { data, error } = await supabase
        .from("reservation_options")
        .select(`
          quantity,
          option_id,
          total_price,
          options(
            id, name, description, price_per_person, pricing_type, flat_price, is_active, created_at, updated_at
          )
        `)
        .eq("reservation_id", reservationId);

      if (error) {
        console.error("Error fetching reservation options:", error);
        return;
      }

      if (data && data.length > 0) {
        const formattedOptions = data
          .filter(item => item.options) // Filter out any null options
          .map(item => ({
            option: item.options as Option,
            quantity: item.quantity,
            total_price: item.total_price // Include stored total_price
          }));
        setReservationOptions(formattedOptions);
        
        // Calculate base price by subtracting options total from total price
        // Use the stored total_price from database instead of recalculating
        const optionsTotal = formattedOptions.reduce((total, item) => {
          return total + (item.total_price || 0);
        }, 0);
        
        setBasePrice(reservation?.total_price ? reservation.total_price - optionsTotal : 0);
        console.log("Formatted options:", formattedOptions);
        console.log("Options total (from DB):", optionsTotal);
        console.log("Base price set to:", reservation?.total_price ? reservation.total_price - optionsTotal : 0);
      } else {
        setReservationOptions([]);
        // If no options, base price is the total price
        setBasePrice(reservation?.total_price || 0);
        console.log("No options found for this reservation");
        console.log("Base price set to total:", reservation?.total_price);
      }
      setOptionsLoaded(true);
    } catch (error) {
      console.error("Error in fetchReservationOptions:", error);
    }
  };

  const getStatusDisplay = (status: string) => {
    switch (status) {
      case "pending":
        return "仮予約";
      case "pending_payment":
        return "決済待ち(仮予約)";
      case "confirmed":
        return "予約確定";
      case "cancelled":
        return "キャンセル済み";
      case "expired":
        return "期限切れ";
      default:
        return status;
    }
  };

  // 事前決済(Square)の支払い状況。onsite・旧データ(未設定)は現地払い扱い
  const getPaymentDisplay = (r: Reservation) => {
    if (r.payment_method === "square_online") {
      switch (r.payment_status) {
        case "paid":
          return <span className="font-medium text-green-600">事前決済済み(Square)</span>;
        case "refunded":
          return <span className="font-medium text-red-600">返金済み(Square)</span>;
        default:
          return <span className="text-amber-600">事前決済・未払い(決済待ち)</span>;
      }
    }
    return "現地払い";
  };

  // Calculate total options price
  const calculateOptionsTotal = () => {
    return reservationOptions.reduce((total, item) => {
      // Use stored total_price if available, otherwise calculate
      if (item.total_price !== undefined) {
        return total + item.total_price;
      }
      // Fallback calculation for new options being added
      if (item.option.pricing_type === 'flat') {
        return total + (item.option.flat_price || 0);
      } else if (item.option.pricing_type === 'per_guest') {
        return total + (item.option.price_per_person * parseInt(guestCount));
      } else {
        return total + (item.option.price_per_person * item.quantity);
      }
    }, 0);
  };

  // Update total price when base price or options change.
  // オプション読込完了前は basePrice=0 のため再計算しない(DB 由来の totalPrice を保持)
  useEffect(() => {
    if (!optionsLoaded) return;
    const newTotal = basePrice + calculateOptionsTotal();
    setTotalPrice(newTotal);
  }, [optionsLoaded, basePrice, reservationOptions]);

  // Handle base price change
  const handleBasePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newBasePrice = parseInt(e.target.value) || 0;
    setBasePrice(newBasePrice);
    setPriceDirty(true);
  };

  // Handle adding an option
  const handleAddOption = () => {
    if (!availableOptions || availableOptions.length === 0) return;
    
    // Add first available option by default
    const newOption = {
      option: availableOptions[0],
      quantity: 1
    };
    
    setReservationOptions([...reservationOptions, newOption]);
    setOptionsDirty(true);
  };

  // Handle removing an option
  const handleRemoveOption = (index: number) => {
    const updatedOptions = [...reservationOptions];
    updatedOptions.splice(index, 1);
    setReservationOptions(updatedOptions);
    setOptionsDirty(true);
  };

  // Handle changing an option
  const handleOptionChange = (index: number, optionId: string) => {
    const option = availableOptions?.find(opt => opt.id === optionId);
    if (!option) return;

    const updatedOptions = [...reservationOptions];
    updatedOptions[index] = {
      ...updatedOptions[index],
      option,
      // 変更前オプションの保存済み金額は無効なので破棄し、再計算させる
      total_price: undefined
    };

    setReservationOptions(updatedOptions);
    setOptionsDirty(true);
  };

  // Handle changing quantity
  const handleQuantityChange = (index: number, change: number) => {
    const updatedOptions = [...reservationOptions];
    const currentOption = updatedOptions[index];
    const newQuantity = Math.max(1, currentOption.quantity + change);
    
    // Limit to guest count if applicable
    const guestCountNum = parseInt(guestCount);
    const maxQuantity = !isNaN(guestCountNum) ? guestCountNum : 6;
    
    updatedOptions[index] = {
      ...currentOption,
      quantity: Math.min(newQuantity, maxQuantity),
      // 数量変更前の保存済み金額は無効なので破棄し、再計算させる
      total_price: undefined
    };

    setReservationOptions(updatedOptions);
    setOptionsDirty(true);
  };

  const generateUserKey = (phone: string) => {
    return phone.replace(/\D/g, ''); // Remove non-digit characters to create user_key
  };

  const handleCustomerDetailNavigation = () => {
    if (onCustomerDetailClick && reservation) {
      const userKey = generateUserKey(reservation.phone);
      onCustomerDetailClick(userKey);
      onOpenChange(false); // Close the dialog
    }
  };

  if (!reservation) return null;

  const handleSave = async () => {
    try {
      // オプション読込に失敗したまま料金を保存すると誤った金額で上書きするため拒否
      if ((priceDirty || optionsDirty) && !optionsLoaded) {
        toast.error("オプション情報の読み込みに失敗しているため料金を保存できません。ダイアログを開き直してください。");
        return;
      }

      // 変更されたフィールドだけを更新する。編集していない項目まで画面の
      // state で全上書きすると、読込途中の値(料金 0 円等)で DB を壊すため
      const updates: Record<string, unknown> = {};
      if (guestName !== reservation.guest_name) updates.guest_name = guestName;
      if (parseInt(guestCount) !== reservation.guest_count) updates.guest_count = parseInt(guestCount);
      if (phone !== reservation.phone) updates.phone = phone;
      if ((email || null) !== (reservation.email || null)) updates.email = email || null;
      if (timeSlot !== reservation.time_slot) updates.time_slot = timeSlot;
      if (date !== reservation.date) updates.date = date;
      // 料金は明示的に編集された時だけ書く
      if ((priceDirty || optionsDirty) && totalPrice !== reservation.total_price) {
        updates.total_price = totalPrice;
      }

      if (Object.keys(updates).length === 0 && !optionsDirty) {
        toast.info("変更はありません");
        setIsEditing(false);
        return;
      }

      // 支払い済み予約の金額変更は Square 決済額と乖離する(差額の自動調整はしない)
      if (reservation.payment_status === "paid" && updates.total_price !== undefined) {
        toast.warning(
          "事前決済済みの予約です。金額の変更は自動では返金/追加請求されません。差額は Square ダッシュボード等で手動対応してください。",
        );
      }

      console.log("Updating reservation with data:", updates);

      if (Object.keys(updates).length > 0) {
        const { error } = await supabase
          .from("reservations")
          .update(updates)
          .eq("id", reservation.id);

        if (error) {
          console.error("Error updating reservation:", error);
          throw error;
        }
      }

      // 人数を変えると、DB 側で男女の内訳と水着レンタルが未回答に戻る(古い内訳を残さない)
      if (updates.guest_count !== undefined) {
        const breakdownKey = guestBreakdownQueryKey(reservation.id);
        const before = queryClient.getQueryData<{ male_count?: number | null }>(breakdownKey) ?? reservation;
        if (before.male_count != null) {
          toast.info("人数を変えたため、男女の人数と水着レンタルは未回答に戻りました。下の欄から入れ直してください");
        }
        await queryClient.invalidateQueries({ queryKey: breakdownKey });
      }

      // If options have been modified, update them too
      if (optionsDirty) {
        // First delete all existing options
        const { error: deleteError } = await supabase
          .from("reservation_options")
          .delete()
          .eq("reservation_id", reservation.id);
          
        if (deleteError) {
          console.error("Error deleting existing options:", deleteError);
          throw deleteError;
        }
        
        // Then insert the new ones if there are any
        if (reservationOptions.length > 0) {
          const optionsToInsert = reservationOptions.map(item => {
            // Calculate total_price based on pricing_type
            let total_price: number;
            if (item.option.pricing_type === 'flat') {
              total_price = item.option.flat_price || 0;
            } else {
              total_price = item.option.price_per_person * item.quantity;
            }

            return {
              reservation_id: reservation.id,
              option_id: item.option.id,
              quantity: item.quantity,
              total_price
            };
          });
          
          const { error: insertError } = await supabase
            .from("reservation_options")
            .insert(optionsToInsert);
            
          if (insertError) {
            console.error("Error inserting new options:", insertError);
            throw insertError;
          }
        }
      }

      const notificationResponse = await supabase.functions.invoke(
        "send-update-notification",
        {
          body: {
            reservationCode: reservation.reservation_code,
          },
        }
      );

      if (notificationResponse.error) {
        console.error("通知の送信に失敗しました:", notificationResponse.error);
        toast.error("予約は更新されましたが、通知の送信に失敗しました");
      } else {
        toast.success("予約情報を更新しました");
      }

      await queryClient.invalidateQueries({ queryKey: ["reservations"] });
      await queryClient.invalidateQueries({
        queryKey: ["reservation", reservation.reservation_code]
      });

      setIsEditing(false);
      setOptionsDirty(false);
      setPriceDirty(false);
    } catch (error) {
      console.error("Error updating reservation:", error);
      toast.error("予約情報の更新に失敗しました");
    }
  };

  const handleCancel = async () => {
    try {
      // 支払い済み(Square事前決済)は返金を伴うため admin-cancel-reservation 経由。
      // 未払いは従来どおり直接 UPDATE
      if (reservation.payment_status === "paid") {
        const { data, error } = await supabase.functions.invoke("admin-cancel-reservation", {
          body: { reservationId: reservation.id },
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
          data?.refunded ? "予約をキャンセルし、全額返金しました" : "予約をキャンセルしました",
        );
      } else {
        const { error } = await supabase
          .from("reservations")
          .update({
            status: "cancelled",
            is_confirmed: true // キャンセル時には is_confirmed を true に設定
          })
          .eq("id", reservation.id);

        if (error) throw error;
        toast.success("予約をキャンセルしました");
      }

      await queryClient.invalidateQueries({ queryKey: ["reservations"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-reservations"] });
      onOpenChange(false);
    } catch (error) {
      console.error("Error cancelling reservation:", error);
      toast.error(error instanceof Error && error.message ? error.message : "予約のキャンセルに失敗しました");
    }
  };

  const handleDateChange = (newDate: Date) => {
    setDate(format(newDate, "yyyy-MM-dd"));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>予約詳細</span>
            {onCustomerDetailClick && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleCustomerDetailNavigation}
                className="flex items-center gap-2"
              >
                <User className="h-4 w-4" />
                顧客詳細
              </Button>
            )}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-[120px_1fr] gap-4 items-center">
            <ReservationDateSelect
              date={date}
              onDateChange={handleDateChange}
              isEditing={isEditing}
              currentReservationId={reservation.id}
            />

            <ReservationTimeSelect
              timeSlot={timeSlot}
              onTimeSlotChange={setTimeSlot}
              isEditing={isEditing}
              date={date}
              currentReservationId={reservation.id}
            />

            <div className="text-muted-foreground">お名前:</div>
            <div>
              {isEditing ? (
                <Input value={guestName} onChange={(e) => setGuestName(e.target.value)} />
              ) : (
                `${reservation.guest_name}様`
              )}
            </div>

            <div className="text-muted-foreground">人数:</div>
            <div>
              {isEditing ? (
                <Select value={guestCount} onValueChange={setGuestCount}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5, 6].map((num) => (
                      <SelectItem key={num} value={num.toString()}>
                        {num}名
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                `${reservation.guest_count}名`
              )}
            </div>

            <div className="text-muted-foreground">電話番号:</div>
            <div>
              {isEditing ? (
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
              ) : (
                reservation.phone
              )}
            </div>

            <div className="text-muted-foreground">メールアドレス:</div>
            <div>
              {isEditing ? (
                <Input value={email} onChange={(e) => setEmail(e.target.value)} />
              ) : (
                reservation.email || "-"
              )}
            </div>

            {/* Price editor - only visible when editing */}
            {isEditing && (
              <>
                <div className="text-muted-foreground">基本料金:</div>
                <div>
                  <Input 
                    type="number" 
                    value={basePrice} 
                    onChange={handleBasePriceChange} 
                    className="w-32"
                  />
                </div>
              </>
            )}
            
            {/* Options section */}
            <div className="text-muted-foreground">選択オプション:</div>
            <div>
              {isEditing ? (
                <div className="space-y-3">
                  {/* Option list */}
                  {reservationOptions.length > 0 ? (
                    <ul className="space-y-2">
                      {reservationOptions.map((item, index) => (
                        <li key={index} className="bg-sauna-wood/10 p-2 rounded-lg border border-sauna-stone/10">
                          <div className="flex justify-between items-center">
                            <div className="flex-1">
                              <Select
                                value={item.option.id}
                                onValueChange={(value) => handleOptionChange(index, value)}
                              >
                                <SelectTrigger className="h-8">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {availableOptions?.map((option) => (
                                    <SelectItem key={option.id} value={option.id}>
                                      {option.name} (
                                        {option.pricing_type === 'flat' 
                                          ? `${formatPrice(option.flat_price || 0)}・一律`
                                          : `${formatPrice(option.price_per_person)}/人`
                                        })
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            
                            <div className="flex items-center ml-2 gap-1">
                              {item.option.pricing_type === 'per_person' && (
                                <>
                                  <Button 
                                    type="button" 
                                    variant="outline" 
                                    size="icon" 
                                    className="h-7 w-7" 
                                    onClick={() => handleQuantityChange(index, -1)}
                                    disabled={item.quantity <= 1}
                                  >
                                    <Minus className="h-3 w-3" />
                                  </Button>
                                  <span className="w-5 text-center">{item.quantity}</span>
                                  <Button 
                                    type="button" 
                                    variant="outline" 
                                    size="icon" 
                                    className="h-7 w-7"
                                    onClick={() => handleQuantityChange(index, 1)}
                                    disabled={item.quantity >= parseInt(guestCount)}
                                  >
                                    <Plus className="h-3 w-3" />
                                  </Button>
                                </>
                              )}
                              
                              <Button 
                                type="button" 
                                variant="ghost" 
                                size="icon" 
                                className="h-7 w-7 ml-1" 
                                onClick={() => handleRemoveOption(index)}
                              >
                                <Trash className="h-3 w-3 text-destructive" />
                              </Button>
                            </div>
                          </div>
                          <div className="text-xs mt-1">
                            小計: {formatPrice(
                              item.option.pricing_type === 'flat' 
                                ? (item.option.flat_price || 0)
                                : item.option.price_per_person * item.quantity
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">選択されているオプションはありません</p>
                  )}
                  
                  {/* Add option button */}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    onClick={handleAddOption}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    オプションを追加
                  </Button>
                  
                  {/* Total options price */}
                  {reservationOptions.length > 0 && (
                    <div className="bg-sauna-stone/10 p-2 rounded-lg mt-2">
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">オプション合計</span>
                        <span className="font-bold">
                          {formatPrice(calculateOptionsTotal())}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                reservationOptions.length > 0 ? (
                  <ul className="space-y-2">
                    {reservationOptions.map((item, index) => (
                      <li key={index} className="bg-sauna-wood/10 p-2 rounded-lg border border-sauna-stone/10">
                        <div className="font-medium text-sm">{item.option.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatPrice(item.option.price_per_person)}/人 × {item.quantity}人 = {formatPrice(item.option.price_per_person * item.quantity)}
                        </div>
                        {item.option.description && (
                          <div className="text-xs text-muted-foreground mt-1">{item.option.description}</div>
                        )}
                      </li>
                    ))}
                    <div className="mt-2 bg-sauna-stone/10 p-2 rounded-lg">
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">オプション合計</span>
                        <span className="font-bold">
                          {formatPrice(calculateOptionsTotal())}
                        </span>
                      </div>
                    </div>
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">選択されているオプションはありません</p>
                )
              )}
            </div>

            <div className="text-muted-foreground">予約コード:</div>
            <div>{reservation.reservation_code}</div>

            <div className="text-muted-foreground">ステータス:</div>
            <div>
              {getStatusDisplay(reservation.status)}
            </div>

            <div className="text-muted-foreground">支払い:</div>
            <div>{getPaymentDisplay(reservation)}</div>

            <div className="text-muted-foreground">料金:</div>
            <div>
              {isEditing ? (
                <div className="bg-sauna-stone/10 p-2 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="font-medium">合計金額</span>
                    <span className="font-bold text-lg">
                      {formatPrice(totalPrice)}
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  {formatPrice(reservation.total_price)} (税込)
                  {basePrice > 0 && reservationOptions.length > 0 && (
                    <div className="text-xs text-muted-foreground mt-1">
                      内訳: 基本料金 {formatPrice(basePrice)} + オプション {formatPrice(calculateOptionsTotal())}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* 男女の人数・水着レンタル: 利用日が 2027-02-01 以降の予約で聞く。代理入力・変更は「編集」とは別に保存する */}
          {!isEditing && (asksGuestBreakdown(reservation.date) || reservation.male_count != null) && (
            <div className="mt-6 space-y-2">
              <h3 className="text-sm font-medium">男女の人数・水着レンタル</h3>
              <AdminGuestBreakdownEditor reservationId={reservation.id} reservation={reservation} />
            </div>
          )}

          {/* ハーブ蒸し: 受付での代理入力・変更（予約内容の「編集」とは別に保存する） */}
          {!isEditing && (
            <div className="mt-6 space-y-2">
              <h3 className="text-sm font-medium">ハーブ蒸し</h3>
              <AdminHerbEditor
                reservationId={reservation.id}
                choice={reservation.herb_choice}
                selection={reservation.herb_selection}
                updatedAt={reservation.herb_updated_at}
                updatedBy={reservation.herb_updated_by}
              />
            </div>
          )}

          {/* 管理者メモセクション */}
          {!isEditing && (
            <div className="mt-6">
              <ReservationMemoEditor 
                reservationId={reservation.id}
                currentMemo={reservation.admin_memo}
              />
            </div>
          )}

          <div className="flex justify-end gap-2">
            {isEditing ? (
              <>
                <Button variant="outline" onClick={() => setIsEditing(false)}>
                  キャンセル
                </Button>
                <Button onClick={handleSave}>保存</Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="destructive"
                      className="flex items-center gap-2"
                    >
                      <XCircle className="h-4 w-4" />
                      予約をキャンセル
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>予約をキャンセルしますか？</AlertDialogTitle>
                      <AlertDialogDescription>
                        この操作は取り消すことができません。予約をキャンセルしてもよろしいですか？
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>戻る</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleCancel}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        キャンセルする
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            ) : (
              <Button onClick={() => setIsEditing(true)}>編集</Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
