-- AlterTable
ALTER TABLE "Item" ADD COLUMN     "unit" TEXT;

-- AlterTable
ALTER TABLE "ShoppingListItem" ADD COLUMN     "quantity" DECIMAL(10,2),
ADD COLUMN     "unit" TEXT;

