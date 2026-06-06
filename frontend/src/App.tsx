import { Routes, Route } from 'react-router-dom'
import Layout from '@/components/Layout'
import AdminLayout from '@/components/AdminLayout'
import AdminGuard from '@/components/AdminGuard'
import Home from '@/pages/Home'
import ProductList from '@/pages/ProductList'
import ProductDetail from '@/pages/ProductDetail'
import Cart from '@/pages/Cart'
import Checkout from '@/pages/Checkout'
import OrderList from '@/pages/OrderList'
import OrderDetail from '@/pages/OrderDetail'
import Login from '@/pages/Login'
import Register from '@/pages/Register'
import UserProfile from '@/pages/UserProfile'
import Payment from '@/pages/Payment'
import PaymentReturn from '@/pages/PaymentReturn'
import CustomerService from '@/pages/CustomerService'
import AdminDashboard from '@/pages/Admin/Dashboard'
import AdminProducts from '@/pages/Admin/Products'
import AdminCategories from '@/pages/Admin/Categories'
import AdminOrders from '@/pages/Admin/Orders'
import AdminKnowledge from '@/pages/Admin/Knowledge'
import AdminTickets from '@/pages/Admin/Tickets'
import AdminUsers from '@/pages/Admin/Users'
import AdminAfterSales from '@/pages/Admin/AfterSales'
import MyTickets from '@/pages/MyTickets'
import FlashSale from '@/pages/FlashSale'
import Promotions from '@/pages/Promotions'
import NewUser from '@/pages/NewUser'
import Favorites from '@/pages/Favorites'
import BrowsingHistory from '@/pages/BrowsingHistory'
import Logistics from '@/pages/Logistics'

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/products" element={<ProductList />} />
        <Route path="/products/:id" element={<ProductDetail />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/payment/:orderId" element={<Payment />} />
        <Route path="/payment/return" element={<PaymentReturn />} />
        <Route path="/orders" element={<OrderList />} />
        <Route path="/orders/:id" element={<OrderDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/profile" element={<UserProfile />} />
        <Route path="/customer-service" element={<CustomerService />} />
        <Route path="/tickets" element={<MyTickets />} />
        <Route path="/flash-sale" element={<FlashSale />} />
        <Route path="/promotions" element={<Promotions />} />
        <Route path="/new-user" element={<NewUser />} />
        <Route path="/favorites" element={<Favorites />} />
        <Route path="/browsing-history" element={<BrowsingHistory />} />
        <Route path="/logistics" element={<Logistics />} />
      </Route>

      {/* 后台管理系统 - 独立布局 + 权限守卫 */}
      <Route path="/admin" element={<AdminGuard />}>
        <Route element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="knowledge" element={<AdminKnowledge />} />
          <Route path="tickets" element={<AdminTickets />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="after-sales" element={<AdminAfterSales />} />
        </Route>
      </Route>
    </Routes>
  )
}

export default App
