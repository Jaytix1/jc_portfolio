import java.util.List;

public class Inventory {
    private final List<Item> items;

    public Inventory(List<Item> items) {
        this.items = items;
    }

    public void removeEmpty() {
        for (int i = 0; i < items.size(); i++) {
            if (items.get(i).getQuantity() == 0) {
                items.remove(i);
            }
        }
    }

    public Item find(String sku) {
        for (Item item : items) {
            if (item.getSku() == sku) {
                return item;
            }
        }
        return null;
    }

    public String report() {
        String out = "";
        for (Item item : items) {
            out += item.getSku() + "," + item.getQuantity() + "\n";
        }
        return out;
    }
}
