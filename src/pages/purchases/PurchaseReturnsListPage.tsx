// src/pages/purchases/PurchaseReturnsListPage.tsx
import React, { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import dayjs, { Dayjs } from "dayjs";
import {
  App as AntApp,
  Button,
  Card,
  ConfigProvider,
  DatePicker,
  Flex,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import type { TableProps } from "antd";
import arEG from "antd/locale/ar_EG";
import enUS from "antd/locale/en_US";
import "dayjs/locale/ar";
import { getAntdThemeConfig } from "@/lib/antdTheme";
import { ArrowLeft, ArrowRight, PackageX, RefreshCw, Wallet } from "lucide-react";

import purchaseReturnService, { PurchaseReturn } from "@/services/purchaseReturnService";
import { formatNumber } from "@/constants";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const PER_PAGE = 20;

const returnItemsTotal = (r: PurchaseReturn) =>
  r.items?.reduce((acc, item) => acc + Number(item.unit_cost) * Number(item.quantity), 0) ?? 0;

const PurchaseReturnsListPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { direction, language } = useLanguage();
  const { resolvedTheme } = useTheme();

  const startDate = searchParams.get("startDate") || "";
  const endDate = searchParams.get("endDate") || "";
  const page = Number(searchParams.get("page") || "1");

  const {
    data: returnsResult,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["purchase-returns-list", startDate, endDate, page],
    queryFn: () =>
      purchaseReturnService.getPurchaseReturns({
        start_date: startDate || null,
        end_date: endDate || null,
        page,
        per_page: PER_PAGE,
      }),
    placeholderData: keepPreviousData,
  });

  const returns: PurchaseReturn[] = returnsResult?.data ?? [];
  const meta = returnsResult?.meta ?? { current_page: page, last_page: 1, total: returns.length };

  const pageTotal = useMemo(
    () => returns.reduce((sum, r) => sum + returnItemsTotal(r), 0),
    [returns],
  );

  const patchParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    setSearchParams(next);
  };

  const handleRangeChange = (values: null | (Dayjs | null)[]) => {
    patchParams({
      startDate: values?.[0] ? values[0].format("YYYY-MM-DD") : null,
      endDate: values?.[1] ? values[1].format("YYYY-MM-DD") : null,
      page: "1",
    });
  };

  const resetFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const hasActiveFilters = !!startDate || !!endDate;

  const columns: TableProps<PurchaseReturn>["columns"] = [
    {
      title: "#",
      key: "row",
      width: 56,
      align: "center",
      render: (_v, _r, index) => (
        <Text type="secondary">{(page - 1) * PER_PAGE + index + 1}</Text>
      ),
    },
    {
      title: "التاريخ",
      dataIndex: "created_at",
      key: "date",
      width: 150,
      render: (value: string | null) =>
        value ? (
          <Space direction="vertical" size={0}>
            <Text>{dayjs(value).format("YYYY-MM-DD")}</Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {dayjs(value).format("HH:mm")}
            </Text>
          </Space>
        ) : (
          "—"
        ),
    },
    {
      title: "الفاتورة",
      dataIndex: "purchase_id",
      key: "purchase_id",
      width: 140,
      render: (purchaseId: number | null, r) =>
        purchaseId != null ? (
          <Tag
            style={{ cursor: "pointer" }}
            onClick={() => navigate(`/purchases/${purchaseId}/manage-items`)}
          >
            {`#${purchaseId}`}
            {r.purchase?.reference_number ? ` (${r.purchase.reference_number})` : ""}
          </Tag>
        ) : (
          "—"
        ),
    },
    {
      title: "المورد",
      key: "supplier",
      width: 160,
      render: (_v, r) => r.supplier?.name ?? "—",
    },
    {
      title: "المستخدم",
      key: "user",
      width: 140,
      render: (_v, r) => r.user?.name ?? "—",
    },
    {
      title: "السبب",
      dataIndex: "reason",
      key: "reason",
      ellipsis: true,
      render: (reason: string | null) => reason ?? "—",
    },
    {
      title: "الأصناف",
      key: "items",
      align: "center",
      width: 80,
      render: (_v, r) => <Tag>{r.items?.length ?? 0}</Tag>,
    },
    {
      title: "الإجمالي",
      key: "total",
      align: "right",
      width: 150,
      render: (_v, r) => (
        <Space size={6} style={{ whiteSpace: "nowrap" }}>
          <Text strong type="danger">
            {formatNumber(returnItemsTotal(r))}
          </Text>
          <Tag style={{ margin: 0 }}>{r.purchase?.currency || "SDG"}</Tag>
        </Space>
      ),
    },
  ];

  return (
    <ConfigProvider
      direction={direction}
      locale={language === "ar" ? arEG : enUS}
      theme={getAntdThemeConfig(resolvedTheme)}
    >
      <AntApp>
        <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Header */}
          <Flex align="center" gap={12} wrap>
            <Button
              type="text"
              icon={direction === "rtl" ? <ArrowRight size={18} /> : <ArrowLeft size={18} />}
              onClick={() => navigate("/purchases")}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <Title level={4} style={{ margin: 0 }}>
                مردودات المشتريات
              </Title>
              <Text type="secondary">سجل المشتريات المرتجعة إلى الموردين</Text>
            </div>
          </Flex>

          {/* Summary */}
          <Flex gap={16} wrap>
            <Card size="small" style={{ minWidth: 200 }}>
              <Statistic
                title="عدد المردودات"
                value={meta.total ?? returns.length}
                prefix={<PackageX size={16} />}
              />
            </Card>
            <Card size="small" style={{ minWidth: 220 }}>
              <Statistic
                title="إجمالي القيمة (الصفحة الحالية)"
                value={formatNumber(pageTotal)}
                prefix={<Wallet size={16} />}
                valueStyle={{ color: "#cf1322" }}
              />
              <Text type="secondary" style={{ fontSize: 12 }}>
                قد تشمل عملات مختلفة حسب فاتورة كل مردود
              </Text>
            </Card>
          </Flex>

          {/* Filters */}
          <Card size="small">
            <Flex gap={12} wrap align="center">
              <RangePicker
                allowClear
                value={startDate && endDate ? [dayjs(startDate), dayjs(endDate)] : null}
                onChange={handleRangeChange}
              />
              {hasActiveFilters && (
                <Button type="link" onClick={resetFilters}>
                  مسح الفلاتر
                </Button>
              )}
              <div style={{ flex: 1 }} />
              <Tooltip title="تحديث">
                <Button
                  icon={<RefreshCw size={16} className={isFetching ? "animate-spin" : ""} />}
                  onClick={() => refetch()}
                  loading={isFetching && !isLoading}
                />
              </Tooltip>
            </Flex>
          </Card>

          {/* Table */}
          <Card size="small" styles={{ body: { padding: 0 } }}>
            <Table<PurchaseReturn>
              rowKey="id"
              size="small"
              columns={columns}
              dataSource={returns}
              loading={isLoading}
              scroll={{ x: 900 }}
              locale={{ emptyText: "لا توجد مردودات مطابقة للفلاتر" }}
              pagination={{
                current: meta.current_page ?? page,
                pageSize: PER_PAGE,
                total: meta.total ?? returns.length,
                showSizeChanger: false,
                showTotal: (total) => `عدد المردودات: ${total}`,
              }}
              onChange={(pagination) => patchParams({ page: String(pagination.current ?? 1) })}
            />
          </Card>
        </div>
      </AntApp>
    </ConfigProvider>
  );
};

export default PurchaseReturnsListPage;
