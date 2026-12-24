"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
var http_1 = require("@angular/common/http");
var MaximoCalls = /** @class */ (function () {
    function MaximoCalls() {
        this.GENERIC_IT_TICKET_CLASSSTRUCTUREID = 1305;
    }
    MaximoCalls.prototype.setHttp = function (http) {
        this.http = http;
    };
    MaximoCalls.prototype.setMaximoUrl = function (url) {
        this.MaximoUrl = url;
    };
    MaximoCalls.prototype.get = function (tail_url) {
        return this.http.get(this.MaximoUrl + tail_url, this.authHeader);
    };
    MaximoCalls.prototype.getWithObjectParams = function (tail_url, structureFilterObject) {
        var urlParams = new http_1.HttpParams();
        for (var prop in structureFilterObject) {
            if (Array.isArray(structureFilterObject[prop])) {
                if (structureFilterObject[prop].length > 0) {
                    urlParams = urlParams.append(prop, structureFilterObject[prop]);
                }
            }
            else if (structureFilterObject[prop]) {
                urlParams = urlParams.append(prop, structureFilterObject[prop]);
            }
        }
        var options = { params: urlParams };
        return this.http.get(this.MaximoUrl + tail_url, Object.assign(options, this.authHeader));
    };
    MaximoCalls.prototype.post = function (tail_url, body) {
        return this.http.post(this.MaximoUrl + tail_url, body, this.authHeader);
    };
    MaximoCalls.prototype.post_noauth = function (tail_url, body) {
        return this.http.post(this.MaximoUrl + tail_url, body);
    };
    MaximoCalls.prototype.postWithObject = function (tail_url, body) {
        return this.http.post(this.MaximoUrl + tail_url, body, this.authHeader);
    };
    MaximoCalls.prototype.patchWithObject = function (tail_url, body) {
        return this.http.patch(this.MaximoUrl + tail_url, body, this.authHeader);
    };
    /****************************************************************************
     * Login/Logout Calls
     * **************************************************************************/
    MaximoCalls.prototype.MaximoLoginCheck = function (username, password) {
        return this.http.get(this.MaximoUrl + '/logincheck', { responseType: 'text', headers: { 'Authorization': 'Basic ' + btoa(username + ':' + password) } });
    };
    MaximoCalls.prototype.setCredentials = function (username, password) {
        this.authHeader = { responseType: 'json', withCredentials: true, headers: { Authorization: 'Basic ' + btoa(username + ':' + password), 'Content-Type': 'application/json' } };
        this.user = username;
    };
    MaximoCalls.prototype.getCurrentUser = function () {
        return this.user;
    };
    MaximoCalls.prototype.clearCredentials = function () {
        this.authHeader = {};
    };
    /****************************************************************************
   * Utility Functions
   * **************************************************************************/
    MaximoCalls.prototype.extractErrorString = function (error) {
        var unknownMessage = 'Unknown Error has occured, contact the Maximo Administrator';
        console.log('type: ' + typeof (error));
        console.log(JSON.stringify(error));
        if (error.status >= 400 && error.status <= 500) {
            var message = unknownMessage;
            var jsonbody = error.error;
            if (jsonbody.error) {
                if (jsonbody.error.message) {
                    message = jsonbody.error.message;
                }
            }
            return message;
        }
        else {
            return unknownMessage;
        }
    };
    /****************************************************************************
     * Get calls for retrieving data
     * **************************************************************************/
    /**
     * Calls maximo to get workorder data from the system.
     */
    MaximoCalls.prototype.getUserWorkOrders = function (owner, status, assetnum, wonum, siteid, location, classification, parent, istask) {
        var filter = {
            owner: owner,
            status: status,
            assetnum: assetnum,
            wonum: wonum,
            siteid: siteid,
            location: location,
            classification: classification,
            parent: parent,
            istask: istask
        };
        return this.getWithObjectParams('/wo', filter);
    };
    /**
     * returns the observable to the current open service requests of the logged in user.
     */
    MaximoCalls.prototype.getServiceRequests = function (owner, ownergroup, reportedby, affectedperson, ticketid, status, classification, searchUnassigned, savedQuery, siteid) {
        var srParams = {
            'owner': owner,
            'ownergroup': ownergroup,
            'reportedby': reportedby,
            'affectedperson': affectedperson,
            'ticketid': ticketid,
            'status': status,
            'classification': classification,
            'searchUnassigned': searchUnassigned,
            'savedQuery': savedQuery,
            'siteid': siteid
        };
        //shallow copy
        if (searchUnassigned) {
            srParams.owner = '';
            srParams.ownergroup = '';
        }
        return this.getWithObjectParams('/sr', srParams);
    };
    MaximoCalls.prototype.getWO = function (wonum) {
        return this.get('wo/' + wonum);
    };
    MaximoCalls.prototype.getLaborRecords = function (wonum) {
        var laborUrl = '/wo/' + wonum + '/labor';
        return this.get(laborUrl);
    };
    MaximoCalls.prototype.getWOChildren = function (parentWonum, getTasks) {
        var searchBody = {
            "parent": parentWonum,
            "task": getTasks
        };
        return this.getWithObjectParams('/wo', searchBody);
    };
    MaximoCalls.prototype.getWOChildTasks = function (parentWonum) {
        return this.getWOChildren(parentWonum, true);
    };
    MaximoCalls.prototype.getWOChildWorkorders = function (parentWonum) {
        return this.getWOChildren(parentWonum, false);
    };
    MaximoCalls.prototype.getMaterialTransRecords = function (wonum) {
        var materialTransUrl = '/wo/' + wonum + '/material';
        return this.get(materialTransUrl);
    };
    MaximoCalls.prototype.searchInventory = function (catalogcode, binnum, itemnum, description, modelnum, location, siteid, minimumquantity) {
        var filter = {
            catalogcode: catalogcode,
            binnum: binnum,
            itemnum: itemnum,
            description: description,
            modelnum: modelnum,
            location: location,
            siteid: siteid,
            minimumquantity: minimumquantity
        };
        return this.getWithObjectParams('/inventory', filter);
    };
    /**
     * Search for people
     */
    MaximoCalls.prototype.searchPeople = function (username) {
        var usernameSearch = {
            "username": username
        };
        return this.getWithObjectParams('/person', usernameSearch);
    };
    MaximoCalls.prototype.getPersonFromEmployeeID = function (empId) {
        return this.get('/person/' + empId);
    };
    /**
     * Search for Locations. location and site are required, type is not
     */
    MaximoCalls.prototype.searchLocations = function (location, siteid, type) {
        var searchparams = {
            "location": location,
            "siteid": siteid,
            "type": type
        };
        return this.getWithObjectParams('/location', searchparams);
    };
    MaximoCalls.prototype.getStorerooms = function () {
        return this.get('/location/storerooms');
    };
    MaximoCalls.prototype.searchAssets = function (assetnum, siteid) {
        var assetSearch = {
            "assetnum": assetnum,
            "siteid": siteid
        };
        return this.getWithObjectParams('/asset', assetSearch);
    };
    MaximoCalls.prototype.issueWOSavedQuery = function (href) {
        var queryBody = {
            query_url: href
        };
        return this.getWithObjectParams('/wo/query', queryBody);
    };
    /**
     * Issue a Workorder query. Uses the shared wo select statement
     */
    MaximoCalls.prototype.issueSRSavedQuery = function (href) {
        var queryBody = {
            "query_url": href
        };
        return this.getWithObjectParams('/sr/query', queryBody);
    };
    /**
     * Returns any saved query for the WO Tracking applicaiton.
     * Will get any public, or private user queries
     */
    MaximoCalls.prototype.getWOSavedQueries = function () {
        return this.get('/objectstructure/mxwo');
    };
    /**
     * Returns any saved query for the SR applicaiton.
     * Will get any public, or private user queries
     */
    MaximoCalls.prototype.getSRSavedQueries = function () {
        return this.get('/objectstructure/mxsr');
    };
    MaximoCalls.prototype.getWOWorkLog = function (wonum) {
        return this.get('/wo/' + wonum + '/worklog');
    };
    MaximoCalls.prototype.getWOCommLog = function (wonum) {
        return this.get('/wo/' + wonum + '/commlog');
    };
    MaximoCalls.prototype.getSRWorkLog = function (srnum) {
        return this.get('/sr/' + srnum + '/worklog');
    };
    MaximoCalls.prototype.getSRCommLog = function (srnum) {
        return this.get('/sr/' + srnum + '/commlog');
    };
    MaximoCalls.prototype.getDomainList = function (domainName) {
        return this.get('/domains/' + domainName);
    };
    MaximoCalls.prototype.getSRSavedStatuses = function () {
        return this.getDomainList('SRSTATUS');
    };
    MaximoCalls.prototype.getWOSavedStatuses = function () {
        return this.getDomainList('WOSTATUS');
    };
    MaximoCalls.prototype.getAssetData = function (assetid) {
        return this.get('/asset/' + assetid);
    };
    /****************************************************************************
     * Setter calls for updating/creating resources
     * **************************************************************************/
    MaximoCalls.prototype.setLaborHours = function (laborCode, refwo, enteredastask, hours, siteid) {
        var laborHoursBody = {
            "laborcode": laborCode,
            "enteredastask": enteredastask,
            "regularhrs": hours,
            "siteid": siteid
        };
        return this.postWithObject('/wo/' + refwo + '/labor', laborHoursBody);
    };
    /**
     * Used to issue materials on a workorder
     */
    MaximoCalls.prototype.setMaterialTransaction = function (assetnum, location, binnum, issueto, issuetype, itemnum, quantity, refwo, siteid, storeloc, tositeid) {
        var body = {
            "assetnum": assetnum,
            "location": location,
            "issueto": issueto,
            "binnum": binnum,
            "issuetype": issuetype,
            "itemnum": itemnum,
            "itemsetid": "IGENTEX",
            "linetype": "ITEM",
            "orgid": "Gentex",
            "quantity": quantity,
            "sendersysid": "Maximo Technician App",
            "siteid": siteid,
            "storeloc": storeloc,
            "tositeid": tositeid
        };
        return this.postWithObject('/wo/' + refwo + '/material', body);
    };
    MaximoCalls.prototype.addSRworkLog = function (srNum, summary, details, clientViewable) {
        var body = {
            "description": summary,
            "description_longdescription": details,
            "clientviewable": clientViewable,
            "refObjectNum": srNum
        };
        return this.postWithObject('/sr/' + srNum + '/worklog', body);
    };
    MaximoCalls.prototype.addWOWorkLog = function (wonum, summary, details, clientViewable) {
        var body = {
            "description": summary,
            "description_longdescription": details,
            "clientviewable": clientViewable,
            "refObjectNum": wonum
        };
        return this.postWithObject('/wo/' + wonum + '/worklog', body);
    };
    MaximoCalls.prototype.changeWOStatus = function (wonum, newStatus, memo) {
        var body = {
            "np_statusmemo": memo,
            "status": newStatus
        };
        return this.patchWithObject('/wo/' + wonum, body);
    };
    MaximoCalls.prototype.changeSRStatus = function (srnum, newStatus, memo) {
        var body = {
            "np_statusmemo": memo,
            "status": newStatus
        };
        return this.patchWithObject('/sr/' + srnum, body);
    };
    MaximoCalls.prototype.createWorkOrder = function (description, siteid, status, parent, owner, estdur, location, asset, isTask, sequence, taskid, worktype) {
        var body = {
            "description": description,
            "siteid": siteid,
            "parent": parent,
            "sequence": sequence,
            "estdur": estdur,
            "location": location,
            "assetnum": asset,
            "taskid": taskid,
            "owner": owner,
            "istask": isTask,
            "worktype": worktype
        };
        return this.postWithObject('/wo', body);
    };
    /**
     *
     * @param description Description of SR
     * @param siteid
     * @param longDescription Make sure to include " on start and end
     * @param owner
     * @param classstructureid
     */
    MaximoCalls.prototype.createSR = function (description, siteid, longDescription, classstructureid, owner) {
        var body = {
            location: location,
            description_longdescription: longDescription,
            classstructureid: classstructureid,
            owner: owner,
            siteid: siteid,
            description: description
        };
        return this.postWithObject('/sr', body);
    };
    MaximoCalls.prototype.createOpenSR = function (description, siteid, longDescription, owner, classstructureid) {
        var body = {
            "description_longdescription": longDescription,
            "classstructureid": classstructureid,
            "owner": owner,
            "siteid": siteid,
            "description": description
        };
        return this.post_noauth('/sr/open', body);
    };
    MaximoCalls.prototype.createBugSR = function (description, longDescription, uniqueUser) {
        return this.createOpenSR(description, 'GENTEXMI', '<div>Submitted by: ' + uniqueUser + '</div>' + longDescription, '', this.GENERIC_IT_TICKET_CLASSSTRUCTUREID);
    };
    MaximoCalls.prototype.updateSR = function (srnum, owner) {
        var body = { "owner": owner };
        return this.patchWithObject('/sr/' + srnum, body);
    };
    MaximoCalls.prototype.updateWO = function (wonum, owner) {
        var body = { "owner": owner };
        return this.patchWithObject('/wo/' + wonum, body);
    };
    return MaximoCalls;
}());
exports.MaximoCalls = MaximoCalls;
