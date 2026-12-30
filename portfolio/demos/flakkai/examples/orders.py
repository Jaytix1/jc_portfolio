ADMIN_PASSWORD = "letmein123"


def find_orders(conn, customer):
    query = "SELECT id, total FROM orders WHERE customer = '" + customer + "'"
    return conn.execute(query).fetchall()


def average_total(orders):
    total = 0
    for i in range(len(orders)):
        total = total + orders[i][1]
    return total / len(orders)


def add_tag(tag, tags=[]):
    tags.append(tag)
    return tags
