import requests
import sys
import json
from datetime import datetime

class WalangGutomAPITester:
    def __init__(self, base_url="https://frm-system.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.admin_token = None
        self.user_token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
        
        result = {
            "test": name,
            "status": "PASS" if success else "FAIL",
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        
        status_icon = "✅" if success else "❌"
        print(f"{status_icon} {name}: {details}")

    def run_test(self, name, method, endpoint, expected_status, data=None, token=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        if token:
            headers['Authorization'] = f'Bearer {token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)

            success = response.status_code == expected_status
            details = f"Status: {response.status_code}"
            
            if not success:
                details += f" (Expected: {expected_status})"
                if response.text:
                    try:
                        error_data = response.json()
                        details += f" - {error_data.get('detail', response.text[:100])}"
                    except:
                        details += f" - {response.text[:100]}"

            self.log_test(name, success, details)
            return success, response.json() if success and response.text else {}

        except Exception as e:
            self.log_test(name, False, f"Error: {str(e)}")
            return False, {}

    def test_setup_admin(self):
        """Test admin setup"""
        print("\n🔧 Setting up admin account...")
        success, response = self.run_test(
            "Setup Admin",
            "POST",
            "auth/setup-admin",
            200
        )
        return success

    def test_admin_login(self):
        """Test admin login"""
        print("\n🔐 Testing admin authentication...")
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data={"email": "admin@wgp.gov.ph", "password": "admin123"}
        )
        if success and 'token' in response:
            self.admin_token = response['token']
            self.log_test("Admin Token Retrieved", True, "Token stored for subsequent tests")
            return True
        return False

    def test_user_registration(self):
        """Test user registration"""
        print("\n👤 Testing user registration...")
        test_user_data = {
            "email": f"testuser_{datetime.now().strftime('%H%M%S')}@test.com",
            "name": "Test User",
            "password": "testpass123"
        }
        
        success, response = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data=test_user_data
        )
        
        if success:
            # Try to login with pending user (should fail)
            login_success, login_response = self.run_test(
                "Pending User Login (Should Fail)",
                "POST",
                "auth/login",
                403,
                data={"email": test_user_data["email"], "password": test_user_data["password"]}
            )
            return success and login_success
        return False

    def test_dashboard_stats(self):
        """Test dashboard statistics"""
        print("\n📊 Testing dashboard stats...")
        success, response = self.run_test(
            "Dashboard Stats",
            "GET",
            "dashboard/stats",
            200,
            token=self.admin_token
        )
        
        if success:
            required_fields = ['total_beneficiaries', 'total_redemptions', 'total_nes', 'current_month']
            missing_fields = [field for field in required_fields if field not in response]
            if missing_fields:
                self.log_test("Dashboard Stats Fields", False, f"Missing fields: {missing_fields}")
                return False
            else:
                self.log_test("Dashboard Stats Fields", True, "All required fields present")
        
        return success

    def test_areas_management(self):
        """Test areas management"""
        print("\n🗺️ Testing areas management...")
        
        # Create province
        province_data = {
            "name": "Test Province",
            "type": "province",
            "parent_id": None
        }
        success1, province_response = self.run_test(
            "Create Province",
            "POST",
            "areas",
            200,
            data=province_data,
            token=self.admin_token
        )
        
        province_id = province_response.get('id') if success1 else None
        
        # Create municipality
        municipality_data = {
            "name": "Test Municipality",
            "type": "municipality",
            "parent_id": province_id
        }
        success2, municipality_response = self.run_test(
            "Create Municipality",
            "POST",
            "areas",
            200,
            data=municipality_data,
            token=self.admin_token
        )
        
        # Get areas
        success3, areas_response = self.run_test(
            "Get Areas",
            "GET",
            "areas",
            200,
            token=self.admin_token
        )
        
        return success1 and success2 and success3

    def test_beneficiaries_management(self):
        """Test beneficiaries management"""
        print("\n👥 Testing beneficiaries management...")
        
        # Create beneficiary
        beneficiary_data = {
            "hhid": f"HH{datetime.now().strftime('%Y%m%d%H%M%S')}",
            "pkno": f"PK{datetime.now().strftime('%H%M%S')}",
            "first_name": "Juan",
            "last_name": "Dela Cruz",
            "middle_name": "Santos",
            "birthdate": "1990-01-01",
            "gender": "male",
            "address": "123 Test Street",
            "barangay": "Test Barangay",
            "municipality": "Test Municipality",
            "province": "Test Province",
            "contact": "09123456789"
        }
        
        success1, beneficiary_response = self.run_test(
            "Create Beneficiary",
            "POST",
            "beneficiaries",
            200,
            data=beneficiary_data,
            token=self.admin_token
        )
        
        beneficiary_id = beneficiary_response.get('id') if success1 else None
        
        # Get beneficiaries
        success2, beneficiaries_response = self.run_test(
            "Get Beneficiaries",
            "GET",
            "beneficiaries",
            200,
            token=self.admin_token
        )
        
        # Update beneficiary
        if beneficiary_id:
            update_data = {"contact": "09987654321"}
            success3, update_response = self.run_test(
                "Update Beneficiary",
                "PUT",
                f"beneficiaries/{beneficiary_id}",
                200,
                data=update_data,
                token=self.admin_token
            )
        else:
            success3 = False
        
        return success1 and success2 and success3, beneficiary_id

    def test_redemption_tracking(self, beneficiary_id):
        """Test redemption tracking"""
        print("\n📅 Testing redemption tracking...")
        
        if not beneficiary_id:
            self.log_test("Redemption Test Skipped", False, "No beneficiary ID available")
            return False
        
        # Create redemption record
        redemption_data = {
            "beneficiary_id": beneficiary_id,
            "hhid": f"HH{datetime.now().strftime('%Y%m%d%H%M%S')}",
            "frm_period": "January 2025",
            "attendance": "present",
            "reason": "",
            "date_recorded": "2025-01-15"
        }
        
        success1, redemption_response = self.run_test(
            "Create Redemption",
            "POST",
            "redemptions",
            200,
            data=redemption_data,
            token=self.admin_token
        )
        
        # Get redemptions
        success2, redemptions_response = self.run_test(
            "Get Redemptions",
            "GET",
            "redemptions",
            200,
            token=self.admin_token
        )
        
        return success1 and success2

    def test_nes_tracking(self, beneficiary_id):
        """Test NES tracking"""
        print("\n📝 Testing NES tracking...")
        
        if not beneficiary_id:
            self.log_test("NES Test Skipped", False, "No beneficiary ID available")
            return False
        
        # Create NES record
        nes_data = {
            "beneficiary_id": beneficiary_id,
            "hhid": f"HH{datetime.now().strftime('%Y%m%d%H%M%S')}",
            "frm_period": "January 2025",
            "attendance": "present",
            "reason": "",
            "date_recorded": "2025-01-15"
        }
        
        success1, nes_response = self.run_test(
            "Create NES Record",
            "POST",
            "nes",
            200,
            data=nes_data,
            token=self.admin_token
        )
        
        # Get NES records
        success2, nes_records_response = self.run_test(
            "Get NES Records",
            "GET",
            "nes",
            200,
            token=self.admin_token
        )
        
        return success1 and success2

    def test_user_management(self):
        """Test user management"""
        print("\n👨‍💼 Testing user management...")
        
        # Get users
        success1, users_response = self.run_test(
            "Get Users",
            "GET",
            "users",
            200,
            token=self.admin_token
        )
        
        # Get pending users
        success2, pending_users_response = self.run_test(
            "Get Pending Users",
            "GET",
            "users?status=pending",
            200,
            token=self.admin_token
        )
        
        return success1 and success2

    def test_audit_logs(self):
        """Test audit logs"""
        print("\n📋 Testing audit logs...")
        
        success, audit_response = self.run_test(
            "Get Audit Logs",
            "GET",
            "audit-logs",
            200,
            token=self.admin_token
        )
        
        return success

    def test_unauthorized_access(self):
        """Test unauthorized access"""
        print("\n🚫 Testing unauthorized access...")
        
        # Try to access admin endpoint without token
        success1, _ = self.run_test(
            "Unauthorized Admin Access",
            "GET",
            "users",
            401
        )
        
        # Try to access with invalid token
        success2, _ = self.run_test(
            "Invalid Token Access",
            "GET",
            "users",
            401,
            token="invalid_token"
        )
        
        return success1 and success2

    def run_all_tests(self):
        """Run all tests"""
        print("🚀 Starting Walang Gutom Program API Tests")
        print("=" * 50)
        
        # Setup admin
        if not self.test_setup_admin():
            print("⚠️ Admin setup failed, but continuing with tests...")
        
        # Admin login
        if not self.test_admin_login():
            print("❌ Admin login failed - cannot continue with authenticated tests")
            return False
        
        # Run all tests
        self.test_user_registration()
        self.test_dashboard_stats()
        self.test_areas_management()
        
        beneficiary_success, beneficiary_id = self.test_beneficiaries_management()
        
        if beneficiary_success:
            self.test_redemption_tracking(beneficiary_id)
            self.test_nes_tracking(beneficiary_id)
        
        self.test_user_management()
        self.test_audit_logs()
        self.test_unauthorized_access()
        
        # Print summary
        print("\n" + "=" * 50)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        print(f"✅ Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%")
        
        return self.tests_passed == self.tests_run

def main():
    tester = WalangGutomAPITester()
    success = tester.run_all_tests()
    
    # Save detailed results
    with open('/app/test_reports/backend_test_results.json', 'w') as f:
        json.dump({
            "summary": {
                "total_tests": tester.tests_run,
                "passed_tests": tester.tests_passed,
                "success_rate": round(tester.tests_passed/tester.tests_run*100, 1) if tester.tests_run > 0 else 0,
                "timestamp": datetime.now().isoformat()
            },
            "detailed_results": tester.test_results
        }, f, indent=2)
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())