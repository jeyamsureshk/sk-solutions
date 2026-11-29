import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search, Plus, Trash2, RefreshCw, X } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

export interface MasterItem {
  id?: number;
  part_id: string;
  description: string | null;
  model: string | null;
  uom: string | null;
  purchase_price: number | null;
  location: string | null;
  category: string | null;
  item_group: string | null;
  in_stock: number | null;
  inactive: string | boolean | null;
}

const isItemInactive = (val: string | boolean | null | undefined): boolean => {
  if (typeof val === 'boolean') return val;
  return String(val || '').trim().toLowerCase() === 'yes';
};

const formatInactiveValue = (val: string | boolean | null | undefined): string => {
  if (val === null || val === undefined || val === '') return '-';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  return String(val);
};

export default function MasterItemScreen() {
  const [items, setItems] = useState<MasterItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Search & dropdown state
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredItems, setFilteredItems] = useState<MasterItem[]>([]);
  const [dropdownVisible, setDropdownVisible] = useState(false);

  // Currently selected item fields (separate cells)
  const [partNumber, setPartNumber] = useState('');
  const [description, setDescription] = useState('');
  const [model, setModel] = useState('');
  const [uom, setUom] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('');
  const [itemGroup, setItemGroup] = useState('');
  const [inStock, setInStock] = useState('');
  const [inactive, setInactive] = useState('');

  // List of added items below
  const [addedItems, setAddedItems] = useState<MasterItem[]>([]);

  // Modal state for creating a new item in Supabase
  const [newItemModalVisible, setNewItemModalVisible] = useState(false);
  const [savingNewItem, setSavingNewItem] = useState(false);
  const [newPartId, setNewPartId] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newModel, setNewModel] = useState('');
  const [newUom, setNewUom] = useState('');
  const [newPurchasePrice, setNewPurchasePrice] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newItemGroup, setNewItemGroup] = useState('');
  const [newInStock, setNewInStock] = useState('');
  const [newInactive, setNewInactive] = useState<'No' | 'Yes'>('No');

  // Fetch all rows from master_item in 1000-row batches
  const fetchAllMasterItems = useCallback(async () => {
    try {
      setLoading(true);
      setFetchError(null);

      const PAGE_SIZE = 1000;
      let allRows: MasterItem[] = [];
      let from = 0;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from('master_item')
          .select(
            'id, part_id, description, model, uom, purchase_price, location, category, item_group, in_stock, inactive'
          )
          .order('part_id', { ascending: true })
          .range(from, from + PAGE_SIZE - 1);

        if (error) {
          throw error;
        }

        if (data && data.length > 0) {
          allRows = [...allRows, ...data];
          from += PAGE_SIZE;
          hasMore = data.length === PAGE_SIZE;
        } else {
          hasMore = false;
        }
      }

      setItems(allRows);
      if (allRows.length === 0) {
        setFetchError('Connected, but 0 rows returned. Check your RLS SELECT policy on master_item.');
      }
    } catch (err: any) {
      console.error('Failed to fetch master_item:', err);
      setFetchError(err?.message || 'Failed to fetch master_item');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllMasterItems();
  }, [fetchAllMasterItems]);

  // Same multi-word normalized search logic
  const handleSearchChange = (text: string) => {
    setSearchQuery(text);

    if (text.trim().length > 0) {
      const normalizedWords = text
        .toLowerCase()
        .split(/\s+/)
        .map((w) => w.replace(/-/g, ''))
        .filter((w) => w.length > 0);

      const filtered = items
        .filter((it) => {
          const normalizedDesc = (it.description || '').toLowerCase().replace(/[\s-]/g, '');
          const normalizedPart = (it.part_id || '').toLowerCase().replace(/[\s-]/g, '');
          const normalizedModel = (it.model || '').toLowerCase().replace(/[\s-]/g, '');
          const normalizedCategory = (it.category || '').toLowerCase().replace(/[\s-]/g, '');
          const normalizedGroup = (it.item_group || '').toLowerCase().replace(/[\s-]/g, '');
          return normalizedWords.every(
            (word) =>
              normalizedDesc.includes(word) ||
              normalizedPart.includes(word) ||
              normalizedModel.includes(word) ||
              normalizedCategory.includes(word) ||
              normalizedGroup.includes(word)
          );
        })
        .slice(0, 50);

      setFilteredItems(filtered);
      setDropdownVisible(filtered.length > 0);
    } else {
      setFilteredItems([]);
      setDropdownVisible(false);
    }
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setFilteredItems([]);
    setDropdownVisible(false);
    setPartNumber('');
    setDescription('');
    setModel('');
    setUom('');
    setPurchasePrice('');
    setLocation('');
    setCategory('');
    setItemGroup('');
    setInStock('');
    setInactive('');
  };

  // Populate separate cells when an item is picked from search
  const handleSelectItem = (item: MasterItem) => {
    setSearchQuery(`${item.part_id} - ${item.model || item.description || ''}`);
    setPartNumber(item.part_id || '');
    setDescription(item.description || '');
    setModel(item.model || '');
    setUom(item.uom || '');
    setPurchasePrice(item.purchase_price != null ? item.purchase_price.toString() : '');
    setLocation(item.location || '');
    setCategory(item.category || '');
    setItemGroup(item.item_group || '');
    setInStock(item.in_stock != null ? item.in_stock.toString() : '');
    setInactive(formatInactiveValue(item.inactive));
    setDropdownVisible(false);
  };

  // Add the currently fetched item to the list below
  const handleAddFetchedItem = () => {
    if (!partNumber.trim()) {
      Alert.alert('Select an Item', 'Search and select an item first before adding.');
      return;
    }

    const entry: MasterItem = {
      part_id: partNumber.trim(),
      description: description.trim() || null,
      model: model.trim() || null,
      uom: uom.trim() || null,
      purchase_price: purchasePrice.trim() ? parseFloat(purchasePrice.trim()) : null,
      location: location.trim() || null,
      category: category.trim() || null,
      item_group: itemGroup.trim() || null,
      in_stock: inStock.trim() ? parseFloat(inStock.trim()) : null,
      inactive: inactive && inactive !== '-' ? inactive : null,
    };

    setAddedItems((prev) => [entry, ...prev]);

    // Clear selection fields for the next item
    setSearchQuery('');
    setPartNumber('');
    setDescription('');
    setModel('');
    setUom('');
    setPurchasePrice('');
    setLocation('');
    setCategory('');
    setItemGroup('');
    setInStock('');
    setInactive('');
  };

  // Remove item from the list below
  const handleRemoveAddedItem = (index: number) => {
    setAddedItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Save a brand new item to Supabase master_item table
  const handleCreateNewItem = async () => {
    const trimmedPartId = newPartId.trim().toUpperCase();
    if (!trimmedPartId) {
      Alert.alert('Required', 'Part Number (part_id) is required.');
      return;
    }

    const parsedPrice = newPurchasePrice.trim() ? parseFloat(newPurchasePrice.trim()) : null;
    if (newPurchasePrice.trim() && isNaN(parsedPrice as number)) {
      Alert.alert('Invalid Purchase Price', 'Purchase Price must be a valid number.');
      return;
    }

    const parsedStock = newInStock.trim() ? parseFloat(newInStock.trim()) : null;
    if (newInStock.trim() && isNaN(parsedStock as number)) {
      Alert.alert('Invalid In Stock', 'In Stock must be a valid number.');
      return;
    }

    try {
      setSavingNewItem(true);

      const payload = {
        part_id: trimmedPartId,
        description: newDescription.trim() || null,
        model: newModel.trim() || null,
        uom: newUom.trim() || null,
        purchase_price: parsedPrice,
        location: newLocation.trim() || null,
        category: newCategory.trim() || null,
        item_group: newItemGroup.trim() || null,
        in_stock: parsedStock,
        inactive: newInactive,
      };

      const { data, error } = await supabase
        .from('master_item')
        .insert(payload)
        .select(
          'id, part_id, description, model, uom, purchase_price, location, category, item_group, in_stock, inactive'
        )
        .single();

      if (error) {
        Alert.alert('Insert Failed', error.message);
        return;
      }

      if (data) {
        setItems((prev) => [data, ...prev]);
        handleSelectItem(data);
      }

      // Reset modal fields & close
      setNewPartId('');
      setNewDescription('');
      setNewModel('');
      setNewUom('');
      setNewPurchasePrice('');
      setNewLocation('');
      setNewCategory('');
      setNewItemGroup('');
      setNewInStock('');
      setNewInactive('No');
      setNewItemModalVisible(false);
      Alert.alert('Success', `${trimmedPartId} added to master_item.`);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to add new item');
    } finally {
      setSavingNewItem(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.container}
          contentContainerStyle={{ paddingBottom: 40 }}
          keyboardShouldPersistTaps="always"
          nestedScrollEnabled
        >
          {/* Header Row */}
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>Master Items</Text>
              <Text style={styles.subtitle}>
                {loading ? 'Loading items...' : `${items.length} items loaded`}
              </Text>
            </View>

            <View style={styles.headerActions}>
              <TouchableOpacity style={styles.iconButton} onPress={fetchAllMasterItems}>
                <RefreshCw size={18} color="#2563eb" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.newItemButton}
                onPress={() => setNewItemModalVisible(true)}
              >
                <Plus size={16} color="#ffffff" />
                <Text style={styles.newItemButtonText}>New Item</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Error Banner */}
          {fetchError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{fetchError}</Text>
            </View>
          )}

          {/* Search Box */}
          <View style={styles.card}>
            <Text style={styles.label}>
              Search Item (Part No / Description / Model / Category / Group)
            </Text>
            <View style={styles.searchInputWrapper}>
              <Search size={18} color="#6b7280" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.searchInput}
                value={searchQuery}
                onChangeText={handleSearchChange}
                placeholder="Type part number or description..."
                placeholderTextColor="#9ca3af"
                onFocus={() => {
                  if (filteredItems.length > 0) setDropdownVisible(true);
                }}
              />
              {loading ? (
                <ActivityIndicator size="small" color="#2563eb" />
              ) : searchQuery.length > 0 ? (
                <TouchableOpacity
                  onPress={handleClearSearch}
                  style={styles.clearSearchBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <X size={18} color="#6b7280" />
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Search Dropdown (keeps red highlight for inactive items) */}
            {dropdownVisible && (
              <View style={styles.dropdownContainer}>
                <ScrollView
                  style={styles.dropdownScroll}
                  keyboardShouldPersistTaps="always"
                  nestedScrollEnabled
                >
                  {filteredItems.map((item, idx) => {
                    const inactiveFlag = isItemInactive(item.inactive);
                    return (
                      <TouchableOpacity
                        key={`${item.part_id}-${idx}`}
                        style={[
                          styles.dropdownItem,
                          inactiveFlag && styles.dropdownItemInactive,
                        ]}
                        onPress={() => handleSelectItem(item)}
                      >
                        <View style={styles.dropdownItemRow}>
                          <Text
                            style={[
                              styles.dropdownPartId,
                              inactiveFlag && styles.inactiveText,
                            ]}
                          >
                            {item.part_id}
                          </Text>
                          {inactiveFlag && (
                            <Text style={styles.inactivePill}>INACTIVE</Text>
                          )}
                        </View>
                        <Text style={styles.dropdownDesc} numberOfLines={1}>
                          {item.model || item.description || 'No description'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* Fetched Item Separate Cells */}
            <View style={styles.cellsGrid}>
              <View style={styles.cellFull}>
                <Text style={styles.cellLabel}>Part Number</Text>
                <TextInput
                  style={[styles.cellInput, styles.readOnlyInput]}
                  value={partNumber}
                  editable={false}
                  placeholder="-"
                />
              </View>

              <View style={styles.cellRow}>

<View style={styles.cell}>
                  <Text style={styles.cellLabel}>In Stock</Text>
                  <TextInput
                    style={[styles.cellInput, styles.readOnlyInput]}
                    value={inStock}
                    editable={false}
                    placeholder="-"
                  />
                </View>
                <View style={styles.cell}>
                  <Text style={styles.cellLabel}>UOM</Text>
                  <TextInput
                    style={[styles.cellInput, styles.readOnlyInput]}
                    value={uom}
                    editable={false}
                    placeholder="-"
                  />
                </View>

                <View style={styles.cell}>
                  <Text style={styles.cellLabel}>Purchase Price</Text>
                  <TextInput
                    style={[styles.cellInput, styles.readOnlyInput]}
                    value={purchasePrice}
                    editable={false}
                    placeholder="-"
                  />
                </View>

               
              </View>

              <View style={styles.cellRow}>


                <View style={styles.cell}>
                  <Text style={styles.cellLabel}>Item Group</Text>
                  <TextInput
                    style={[styles.cellInput, styles.readOnlyInput]}
                    value={itemGroup}
                    editable={false}
                    placeholder="-"
                  />
                </View>
 <View style={styles.cell}>
                  <Text style={styles.cellLabel}>Location</Text>
                  <TextInput
                    style={[styles.cellInput, styles.readOnlyInput]}
                    value={location}
                    editable={false}
                    placeholder="-"
                  />
                </View>
              </View>
            </View>

            {/* Add Fetched Item Button */}
            <TouchableOpacity style={styles.addButton} onPress={handleAddFetchedItem}>
              <Plus size={18} color="#ffffff" />
              <Text style={styles.addButtonText}>Add Item Below</Text>
            </TouchableOpacity>
          </View>

          {/* Added Items List Below */}
          <View style={styles.listSection}>
            <Text style={styles.sectionTitle}>Added Items ({addedItems.length})</Text>

            {addedItems.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>No items added yet.</Text>
              </View>
            ) : (
              addedItems.map((item, index) => {
                const inactiveFlag = isItemInactive(item.inactive);
                return (
                  <View
                    key={`${item.part_id}-${index}`}
                    style={[
                      styles.addedCard,
                      inactiveFlag && styles.addedCardInactive,
                    ]}
                  >
                    <View style={styles.addedCardHeader}>
                      <View style={styles.dropdownItemRow}>
                        <Text
                          style={[
                            styles.addedPartId,
                            inactiveFlag && styles.inactiveText,
                          ]}
                        >
                          {item.part_id}
                        </Text>
                        {inactiveFlag && (
                          <Text style={[styles.inactivePill, { marginLeft: 8 }]}>
                            INACTIVE
                          </Text>
                        )}
                      </View>
                      <TouchableOpacity
                        style={styles.deleteBtn}
                        onPress={() => handleRemoveAddedItem(index)}
                      >
                        <Trash2 size={16} color="#ffffff" />
                      </TouchableOpacity>
                    </View>

                    {(item.model || item.description) && (
                      <Text style={styles.addedDesc}>{item.model || item.description}</Text>
                    )}

                    <View style={styles.badgeRow}>

  <View style={styles.badge}>
                        <Text style={styles.badgeLabel}>In Stock</Text>
                        <Text style={styles.badgeValue}>
                          {item.in_stock != null ? item.in_stock : '-'}
                        </Text>
                      </View>
                      <View style={styles.badge}>
                        <Text style={styles.badgeLabel}>UOM</Text>
                        <Text style={styles.badgeValue}>{item.uom || '-'}</Text>
                      </View>
                      <View style={styles.badge}>
                        <Text style={styles.badgeLabel}>Purchase Price</Text>
                        <Text style={styles.badgeValue}>
                          {item.purchase_price != null ? item.purchase_price : '-'}
                        </Text>
                      </View>
                      
                    </View>

                    <View style={styles.badgeRow}>
                      <View style={styles.badge}>
                        <Text style={styles.badgeLabel}>Item Group</Text>
                        <Text style={styles.badgeValue}>{item.item_group || '-'}</Text>
                      </View>
                      <View style={styles.badge}>
                        <Text style={styles.badgeLabel}>Location</Text>
                        <Text style={styles.badgeValue}>{item.location || '-'}</Text>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal: Add New Item to Supabase master_item */}
      <Modal
        visible={newItemModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setNewItemModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add New Master Item</Text>
              <TouchableOpacity onPress={() => setNewItemModalVisible(false)}>
                <X size={22} color="#374151" />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.cellLabel}>Part Number *</Text>
              <TextInput
                style={styles.modalInput}
                value={newPartId}
                onChangeText={setNewPartId}
                placeholder="e.g. RVL-1001"
                autoCapitalize="characters"
              />

              <Text style={styles.cellLabel}>Description</Text>
              <TextInput
                style={styles.modalInput}
                value={newDescription}
                onChangeText={setNewDescription}
                placeholder="Item description"
              />

              <Text style={styles.cellLabel}>Model</Text>
              <TextInput
                style={styles.modalInput}
                value={newModel}
                onChangeText={setNewModel}
                placeholder="Model name"
              />

              <View style={styles.cellRow}>
                <View style={styles.cell}>
                  <Text style={styles.cellLabel}>UOM</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={newUom}
                    onChangeText={setNewUom}
                    placeholder="NOS / PCS"
                  />
                </View>

                <View style={styles.cell}>
                  <Text style={styles.cellLabel}>Purchase Price</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={newPurchasePrice}
                    onChangeText={setNewPurchasePrice}
                    placeholder="e.g. 125.50"
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>

              <View style={styles.cellRow}>
                <View style={styles.cell}>
                  <Text style={styles.cellLabel}>Location</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={newLocation}
                    onChangeText={setNewLocation}
                    placeholder="e.g. Rack A-04"
                  />
                </View>

                <View style={styles.cell}>
                  <Text style={styles.cellLabel}>Category</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={newCategory}
                    onChangeText={setNewCategory}
                    placeholder="e.g. Electronics"
                  />
                </View>
              </View>

              <View style={styles.cellRow}>
                <View style={styles.cell}>
                  <Text style={styles.cellLabel}>Item Group</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={newItemGroup}
                    onChangeText={setNewItemGroup}
                    placeholder="e.g. Resistors"
                  />
                </View>

                <View style={styles.cell}>
                  <Text style={styles.cellLabel}>In Stock</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={newInStock}
                    onChangeText={setNewInStock}
                    placeholder="e.g. 500"
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>

              <Text style={styles.cellLabel}>Inactive</Text>
              <View style={styles.toggleRow}>
                <TouchableOpacity
                  style={[
                    styles.toggleBtn,
                    newInactive === 'No' && styles.toggleBtnActiveNo,
                  ]}
                  onPress={() => setNewInactive('No')}
                >
                  <Text
                    style={[
                      styles.toggleBtnText,
                      newInactive === 'No' && styles.toggleBtnTextSelected,
                    ]}
                  >
                    No
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.toggleBtn,
                    newInactive === 'Yes' && styles.toggleBtnActiveYes,
                  ]}
                  onPress={() => setNewInactive('Yes')}
                >
                  <Text
                    style={[
                      styles.toggleBtnText,
                      newInactive === 'Yes' && styles.toggleBtnTextSelected,
                    ]}
                  >
                    Yes
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.saveNewBtn, savingNewItem && { opacity: 0.6 }]}
                onPress={handleCreateNewItem}
                disabled={savingNewItem}
              >
                <Text style={styles.saveNewBtnText}>
                  {savingNewItem ? 'Saving...' : 'Save to Master Item'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  container: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  subtitle: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    backgroundColor: '#ffffff',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  newItemButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2563eb',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 4,
  },
  newItemButtonText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 13,
  },
  errorBanner: {
    backgroundColor: '#fee2e2',
    borderColor: '#ef4444',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 13,
    fontWeight: '500',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    elevation: 2,
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 10,
    backgroundColor: '#f9fafb',
  },
  searchInput: {
    flex: 1,
    height: 44,
    fontSize: 15,
    color: '#111827',
  },
  dropdownContainer: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    backgroundColor: '#ffffff',
    maxHeight: 200,
    overflow: 'hidden',
  },
  dropdownScroll: {
    maxHeight: 200,
  },
  dropdownItem: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  dropdownItemInactive: {
    backgroundColor: '#fef2f2',
  },
  dropdownItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dropdownPartId: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1f2937',
  },
  dropdownDesc: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  inactivePill: {
    fontSize: 10,
    fontWeight: '700',
    color: '#dc2626',
    backgroundColor: '#fee2e2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
  inactiveText: {
    color: '#dc2626',
  },
  cellsGrid: {
    marginTop: 12,
    gap: 8,
  },
  cellFull: {
    width: '100%',
  },
  cellRow: {
    flexDirection: 'row',
    gap: 8,
  },
  cell: {
    flex: 1,
  },
  cellLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4b5563',
    marginBottom: 4,
  },
  cellInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    color: '#111827',
  },
  readOnlyInput: {
    backgroundColor: '#f3f4f6',
    fontWeight: '600',
  },
  addButton: {
    marginTop: 14,
    backgroundColor: '#10b981',
    borderRadius: 8,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  listSection: {
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  emptyState: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  emptyText: {
    color: '#9ca3af',
    fontSize: 14,
  },
  addedCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    elevation: 1,
  },
  addedCardInactive: {
    borderColor: '#ef4444',
    backgroundColor: '#fef2f2',
  },
  addedCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  addedPartId: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  addedDesc: {
    fontSize: 13,
    color: '#4b5563',
    marginTop: 2,
    marginBottom: 8,
  },
  deleteBtn: {
    backgroundColor: '#ef4444',
    padding: 6,
    borderRadius: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  badge: {
    flex: 1,
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 6,
    padding: 6,
  },
  badgeLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#6b7280',
  },
  badgeValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1f2937',
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#ffffff',
    marginBottom: 10,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d1d5db',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
  },
  toggleBtnActiveNo: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  toggleBtnActiveYes: {
    backgroundColor: '#dc2626',
    borderColor: '#dc2626',
  },
  toggleBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  toggleBtnTextSelected: {
    color: '#ffffff',
  },
  saveNewBtn: {
    backgroundColor: '#2563eb',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  saveNewBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  clearSearchBtn: {
    padding: 4,
    marginLeft: 4,
  },
});
