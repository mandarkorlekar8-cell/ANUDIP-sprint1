// ========================================
// STUDENT EXPENSE MANAGEMENT - SERVER
// ========================================

const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const bcrypt = require("bcryptjs");

const app = express();

// ========================================
// MIDDLEWARE
// ========================================

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// ========================================
// MYSQL CONNECTION
// ========================================

const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "mandar",
    database: "student_expense_manager"
});

db.connect((err) => {
    if (err) {
        console.error("MySQL connection failed:", err.message);
        return;
    }

    console.log("MySQL connected successfully!");
});

// ========================================
// TEST API
// ========================================

app.get("/api/test", (req, res) => {
    res.json({
        message: "Backend is working!"
    });
});

// ========================================
// REGISTER
// ========================================

app.post("/api/register", async (req, res) => {

    const {
        full_name,
        email,
        phone,
        password
    } = req.body;

    if (!full_name || !email || !password) {
        return res.status(400).json({
            message: "Full name, email and password are required."
        });
    }

    try {

        const checkSql = `
            SELECT id
            FROM users
            WHERE email = ?
        `;

        db.query(checkSql, [email], async (err, results) => {

            if (err) {
                console.error(err);

                return res.status(500).json({
                    message: "Database error."
                });
            }

            if (results.length > 0) {
                return res.status(400).json({
                    message: "Email already registered."
                });
            }

            const hashedPassword = await bcrypt.hash(password, 10);

            const insertSql = `
                INSERT INTO users
                (full_name, email, phone, password)
                VALUES (?, ?, ?, ?)
            `;

            db.query(
                insertSql,
                [
                    full_name,
                    email,
                    phone || null,
                    hashedPassword
                ],
                (err, result) => {

                    if (err) {
                        console.error(err);

                        return res.status(500).json({
                            message: "Failed to register student."
                        });
                    }

                    res.status(201).json({
                        message: "Student registered successfully!",
                        userId: result.insertId
                    });
                }
            );
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Server error."
        });
    }
});

// ========================================
// LOGIN
// ========================================

app.post("/api/login", async (req, res) => {

    const {
        email,
        password
    } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            message: "Email and password are required."
        });
    }

    try {

        const sql = `
            SELECT
                id,
                full_name,
                email,
                password
            FROM users
            WHERE email = ?
        `;

        db.query(sql, [email], async (err, results) => {

            if (err) {
                console.error(err);

                return res.status(500).json({
                    message: "Database error."
                });
            }

            if (results.length === 0) {
                return res.status(401).json({
                    message: "Invalid email or password."
                });
            }

            const user = results[0];

            let passwordMatch = false;

            if (
                user.password &&
                user.password.startsWith("$2")
            ) {

                passwordMatch = await bcrypt.compare(
                    password,
                    user.password
                );

            } else {

                passwordMatch = password === user.password;
            }

            if (!passwordMatch) {
                return res.status(401).json({
                    message: "Invalid email or password."
                });
            }

            res.json({
                message: "Login successful!",
                userId: user.id,
                full_name: user.full_name,
                email: user.email
            });
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Server error."
        });
    }
});

// ========================================
// ADD EXPENSE
// ========================================

app.post("/api/expenses", (req, res) => {

    const {
        user_id,
        amount,
        category,
        expense_date,
        description
    } = req.body;

    if (
        !user_id ||
        amount === undefined ||
        amount === null ||
        !category ||
        !expense_date
    ) {

        return res.status(400).json({
            message: "User, amount, category and date are required."
        });
    }

    const numericAmount = Number(amount);

    if (
        isNaN(numericAmount) ||
        numericAmount <= 0
    ) {

        return res.status(400).json({
            message: "Amount must be greater than 0."
        });
    }

    const checkUserSql = `
        SELECT id
        FROM users
        WHERE id = ?
    `;

    db.query(
        checkUserSql,
        [user_id],
        (err, userResults) => {

            if (err) {
                console.error(err);

                return res.status(500).json({
                    message: "Database error."
                });
            }

            if (userResults.length === 0) {
                return res.status(404).json({
                    message: "User not found."
                });
            }

            const insertSql = `
                INSERT INTO expenses
                (
                    user_id,
                    amount,
                    category,
                    expense_date,
                    description
                )
                VALUES (?, ?, ?, ?, ?)
            `;

            db.query(
                insertSql,
                [
                    user_id,
                    numericAmount,
                    category,
                    expense_date,
                    description || null
                ],
                (err, result) => {

                    if (err) {
                        console.error(err);

                        return res.status(500).json({
                            message: "Failed to add expense."
                        });
                    }

                    res.status(201).json({
                        message: "Expense added successfully!",
                        expenseId: result.insertId
                    });
                }
            );
        }
    );
});

// ========================================
// GET EXPENSES
// ========================================

app.get("/api/expenses", (req, res) => {

    const userId = req.query.user_id;

    if (!userId) {
        return res.status(400).json({
            message: "User ID is required."
        });
    }

    const sql = `
        SELECT
            id,
            user_id,
            amount,
            category,
            expense_date,
            description
        FROM expenses
        WHERE user_id = ?
        ORDER BY expense_date DESC, id DESC
    `;

    db.query(sql, [userId], (err, results) => {

        if (err) {
            console.error(err);

            return res.status(500).json({
                message: "Failed to fetch expenses."
            });
        }

        res.json(results);
    });
});

// ========================================
// UPDATE EXPENSE
// ========================================

app.put("/api/expenses/:id", (req, res) => {

    const expenseId = req.params.id;

    const {
        user_id,
        amount,
        category,
        expense_date,
        description
    } = req.body;

    if (
        !user_id ||
        amount === undefined ||
        amount === null ||
        !category ||
        !expense_date
    ) {

        return res.status(400).json({
            message: "User, amount, category and date are required."
        });
    }

    const numericAmount = Number(amount);

    if (
        isNaN(numericAmount) ||
        numericAmount <= 0
    ) {

        return res.status(400).json({
            message: "Amount must be greater than 0."
        });
    }

    const sql = `
        UPDATE expenses
        SET
            amount = ?,
            category = ?,
            expense_date = ?,
            description = ?
        WHERE id = ?
        AND user_id = ?
    `;

    db.query(
        sql,
        [
            numericAmount,
            category,
            expense_date,
            description || null,
            expenseId,
            user_id
        ],
        (err, result) => {

            if (err) {
                console.error(err);

                return res.status(500).json({
                    message: "Failed to update expense."
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: "Expense not found."
                });
            }

            res.json({
                message: "Expense updated successfully!"
            });
        }
    );
});

// ========================================
// DELETE EXPENSE
// ========================================

app.delete("/api/expenses/:id", (req, res) => {

    const expenseId = req.params.id;
    const userId = req.query.user_id;

    if (!userId) {
        return res.status(400).json({
            message: "User ID is required."
        });
    }

    const sql = `
        DELETE FROM expenses
        WHERE id = ?
        AND user_id = ?
    `;

    db.query(
        sql,
        [expenseId, userId],
        (err, result) => {

            if (err) {
                console.error(err);

                return res.status(500).json({
                    message: "Failed to delete expense."
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: "Expense not found."
                });
            }

            res.json({
                message: "Expense deleted successfully!"
            });
        }
    );
});

// ========================================
// DASHBOARD
// ========================================

app.get("/api/dashboard/:userId", (req, res) => {

    const userId = req.params.userId;

    const totalSql = `
        SELECT
            COALESCE(SUM(amount), 0) AS total_expenses
        FROM expenses
        WHERE user_id = ?
    `;

    const monthlySql = `
        SELECT
            COALESCE(SUM(amount), 0) AS monthly_expenses
        FROM expenses
        WHERE user_id = ?
        AND YEAR(expense_date) = YEAR(CURDATE())
        AND MONTH(expense_date) = MONTH(CURDATE())
    `;

    const countSql = `
        SELECT
            COUNT(*) AS transaction_count
        FROM expenses
        WHERE user_id = ?
    `;

    const topCategorySql = `
        SELECT
            category,
            SUM(amount) AS category_total
        FROM expenses
        WHERE user_id = ?
        GROUP BY category
        ORDER BY category_total DESC
        LIMIT 1
    `;

    const recentSql = `
        SELECT
            id,
            amount,
            category,
            expense_date,
            description
        FROM expenses
        WHERE user_id = ?
        ORDER BY expense_date DESC, id DESC
        LIMIT 5
    `;

    const categorySql = `
        SELECT
            category,
            SUM(amount) AS total
        FROM expenses
        WHERE user_id = ?
        GROUP BY category
        ORDER BY total DESC
    `;

    db.query(totalSql, [userId], (err, totalResults) => {

        if (err) {
            console.error(err);
            return res.status(500).json({
                message: "Failed to load dashboard."
            });
        }

        db.query(monthlySql, [userId], (err, monthlyResults) => {

            if (err) {
                console.error(err);
                return res.status(500).json({
                    message: "Failed to load dashboard."
                });
            }

            db.query(countSql, [userId], (err, countResults) => {

                if (err) {
                    console.error(err);
                    return res.status(500).json({
                        message: "Failed to load dashboard."
                    });
                }

                db.query(
                    topCategorySql,
                    [userId],
                    (err, topResults) => {

                        if (err) {
                            console.error(err);
                            return res.status(500).json({
                                message: "Failed to load dashboard."
                            });
                        }

                        db.query(
                            recentSql,
                            [userId],
                            (err, recentResults) => {

                                if (err) {
                                    console.error(err);
                                    return res.status(500).json({
                                        message: "Failed to load dashboard."
                                    });
                                }

                                db.query(
                                    categorySql,
                                    [userId],
                                    (err, categoryResults) => {

                                        if (err) {
                                            console.error(err);
                                            return res.status(500).json({
                                                message: "Failed to load dashboard."
                                            });
                                        }

                                        res.json({

                                            totalExpenses:
                                                Number(
                                                    totalResults[0].total_expenses
                                                ),

                                            monthlyExpenses:
                                                Number(
                                                    monthlyResults[0].monthly_expenses
                                                ),

                                            transactionCount:
                                                Number(
                                                    countResults[0].transaction_count
                                                ),

                                            topCategory:
                                                topResults.length > 0
                                                    ? topResults[0].category
                                                    : "None",

                                            recentExpenses:
                                                recentResults,

                                            categoryTotals:
                                                categoryResults
                                        });
                                    }
                                );
                            }
                        );
                    }
                );
            });
        });
    });
});

// ========================================
// START SERVER
// ========================================

app.listen(5000, () => {

    console.log(
        "Server running at http://localhost:5000"
    );

});