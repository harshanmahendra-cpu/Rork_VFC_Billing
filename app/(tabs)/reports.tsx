import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Download, TrendingUp, ShoppingBag, DollarSign, Award } from 'lucide-react-native';
import { useApp } from '@/contexts/AppContext';
import { SimpleBarChart } from '@/components/SimpleChart';
import { formatCurrency, formatDate, getDateRange, filterOrdersByDate, getTopSellingItems, generateCSV } from '@/utils/helpers';
import Colors from '@/constants/colors';

type FilterType = 'today' | 'week' | 'month' | 'year';

export default function ReportsScreen() {
  const { completedOrders, settings } = useApp();
  const [filter, setFilter] = useState<FilterType>('today');

  const { filteredOrders, stats } = useMemo(() => {
    const { start, end } = getDateRange(filter);
    const orders = filterOrdersByDate(completedOrders, start, end);
    
    const totalRevenue = orders.reduce((sum, o) => sum + o.total, 0);
    const totalOrders = orders.length;
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    const tableOrders = orders.filter(o => o.orderType === 'table').length;
    const takeawayOrders = orders.filter(o => o.orderType === 'takeaway').length;
    const topItems = getTopSellingItems(orders, 5);

    return {
      filteredOrders: orders,
      stats: {
        totalRevenue,
        totalOrders,
        avgOrderValue,
        tableOrders,
        takeawayOrders,
        topItems,
      },
    };
  }, [completedOrders, filter]);

  const chartData = useMemo(() => {
    const grouped: Record<string, number> = {};
    
    filteredOrders.forEach(order => {
      if (!order.completedAt) return;
      const date = new Date(order.completedAt);
      let key: string;
      
      if (filter === 'today') {
        key = date.toLocaleTimeString('en-IN', { hour: '2-digit' });
      } else if (filter === 'week') {
        key = date.toLocaleDateString('en-IN', { weekday: 'short' });
      } else if (filter === 'month') {
        key = date.getDate().toString();
      } else {
        key = date.toLocaleDateString('en-IN', { month: 'short' });
      }
      
      grouped[key] = (grouped[key] || 0) + order.total;
    });

    return Object.entries(grouped).map(([label, value]) => ({ label, value }));
  }, [filteredOrders, filter]);

  const handleExportCSV = async () => {
    if (filteredOrders.length === 0) {
      Alert.alert('No Data', 'No orders to export for the selected period.');
      return;
    }

    try {
      const csv = generateCSV(filteredOrders);
      
      if (Platform.OS === 'web') {
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${settings.restaurantName.replace(/\s+/g, '_')}_report_${filter}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        Alert.alert('Success', 'Report downloaded successfully!');
      } else {
        Alert.alert('Export', 'CSV export is available on web. Use the web version to download reports.');
      }
    } catch (error) {
      console.error('Export error:', error);
      Alert.alert('Error', 'Failed to export report. Please try again.');
    }
  };

  const filterLabels: Record<FilterType, string> = {
    today: 'Today',
    week: 'Last 7 Days',
    month: 'This Month',
    year: 'This Year',
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Reports</Text>
        <TouchableOpacity style={styles.exportButton} onPress={handleExportCSV}>
          <Download color={Colors.textWhite} size={18} />
          <Text style={styles.exportButtonText}>Export CSV</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.filterContainer}>
        {(['today', 'week', 'month', 'year'] as FilterType[]).map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterButton, filter === f && styles.filterButtonActive]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.filterButtonText, filter === f && styles.filterButtonTextActive]}>
              {filterLabels[f]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, styles.statCardPrimary]}>
            <View style={styles.statIcon}>
              <DollarSign color={Colors.textWhite} size={24} />
            </View>
            <Text style={styles.statLabelLight}>Total Revenue</Text>
            <Text style={styles.statValueLight}>{formatCurrency(stats.totalRevenue)}</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: Colors.successLight }]}>
              <ShoppingBag color={Colors.success} size={20} />
            </View>
            <Text style={styles.statLabel}>Total Orders</Text>
            <Text style={styles.statValue}>{stats.totalOrders}</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: Colors.warningLight }]}>
              <TrendingUp color={Colors.warning} size={20} />
            </View>
            <Text style={styles.statLabel}>Avg Order Value</Text>
            <Text style={styles.statValue}>{formatCurrency(stats.avgOrderValue)}</Text>
          </View>
        </View>

        <View style={styles.orderTypeStats}>
          <View style={styles.orderTypeStat}>
            <Text style={styles.orderTypeLabel}>Table Orders</Text>
            <Text style={styles.orderTypeValue}>{stats.tableOrders}</Text>
          </View>
          <View style={styles.orderTypeDivider} />
          <View style={styles.orderTypeStat}>
            <Text style={styles.orderTypeLabel}>Takeaway Orders</Text>
            <Text style={styles.orderTypeValue}>{stats.takeawayOrders}</Text>
          </View>
        </View>

        {chartData.length > 0 && (
          <View style={styles.chartSection}>
            <Text style={styles.sectionTitle}>Sales Overview</Text>
            <View style={styles.chartCard}>
              <SimpleBarChart data={chartData} height={160} barColor={Colors.primary} />
            </View>
          </View>
        )}

        <View style={styles.topItemsSection}>
          <View style={styles.sectionHeader}>
            <Award color={Colors.warning} size={20} />
            <Text style={styles.sectionTitle}>Top Selling Items</Text>
          </View>
          
          {stats.topItems.length > 0 ? (
            stats.topItems.map((item, index) => (
              <View key={index} style={styles.topItemCard}>
                <View style={styles.topItemRank}>
                  <Text style={styles.topItemRankText}>{index + 1}</Text>
                </View>
                <View style={styles.topItemInfo}>
                  <Text style={styles.topItemName}>{item.name}</Text>
                  <Text style={styles.topItemStats}>
                    {item.quantity} sold • {formatCurrency(item.revenue)}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyTopItems}>
              <Text style={styles.emptyText}>No sales data for this period</Text>
            </View>
          )}
        </View>

        <View style={styles.recentOrdersSection}>
          <Text style={styles.sectionTitle}>Recent Orders</Text>
          
          {filteredOrders.slice(0, 10).map((order) => (
            <View key={order.id} style={styles.orderCard}>
              <View style={styles.orderCardHeader}>
                <View>
                  <Text style={styles.orderId}>#{order.id.slice(-6).toUpperCase()}</Text>
                  <Text style={styles.orderDate}>
                    {order.completedAt ? formatDate(order.completedAt) : ''}
                  </Text>
                </View>
                <View style={styles.orderCardRight}>
                  <Text style={styles.orderTotal}>{formatCurrency(order.total)}</Text>
                  <View style={[styles.orderTypeBadge, order.orderType === 'table' ? styles.orderTypeBadgeTable : styles.orderTypeBadgeTakeaway]}>
                    <Text style={styles.orderTypeBadgeText}>
                      {order.orderType === 'table' ? `Table ${order.tableNumber}` : 'Takeaway'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ))}

          {filteredOrders.length === 0 && (
            <View style={styles.emptyOrders}>
              <Text style={styles.emptyText}>No completed orders for this period</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.text,
  },
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.success,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  exportButtonText: {
    color: Colors.textWhite,
    fontWeight: '600',
    fontSize: 14,
  },
  filterContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: Colors.surface,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 10,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: 10,
    alignItems: 'center',
  },
  filterButtonActive: {
    backgroundColor: Colors.primary,
  },
  filterButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  filterButtonTextActive: {
    color: Colors.textWhite,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    width: '47%',
    flexGrow: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  statCardPrimary: {
    backgroundColor: Colors.primary,
    width: '100%',
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  statLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  statLabelLight: {
    fontSize: 12,
    color: Colors.textWhite,
    opacity: 0.8,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.text,
  },
  statValueLight: {
    fontSize: 26,
    fontWeight: '700',
    color: Colors.textWhite,
  },
  orderTypeStats: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  orderTypeStat: {
    flex: 1,
    alignItems: 'center',
  },
  orderTypeDivider: {
    width: 1,
    backgroundColor: Colors.border,
    marginHorizontal: 16,
  },
  orderTypeLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  orderTypeValue: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.text,
  },
  chartSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  chartCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
  },
  topItemsSection: {
    marginBottom: 20,
  },
  topItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  topItemRank: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.warningLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  topItemRankText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.warning,
  },
  topItemInfo: {
    flex: 1,
  },
  topItemName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  topItemStats: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  emptyTopItems: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  recentOrdersSection: {
    marginBottom: 20,
  },
  orderCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  orderCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  orderId: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  orderDate: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  orderCardRight: {
    alignItems: 'flex-end',
  },
  orderTotal: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.primary,
  },
  orderTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 4,
  },
  orderTypeBadgeTable: {
    backgroundColor: Colors.successLight,
  },
  orderTypeBadgeTakeaway: {
    backgroundColor: '#E0E7FF',
  },
  orderTypeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.text,
  },
  emptyOrders: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
  },
});
